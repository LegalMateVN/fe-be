import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { Model } from 'mongoose';
import { detectMimeType } from 'src/common/file-signature';
import { t } from '../../i18n/messages';
import {
  CONSULTATION_ATTACHMENT_PREFIX,
  MinioService,
} from '../minio/minio.service';
import {
  ConsultationMessage,
  MessageAttachment,
} from './schemas/consultation-message.schema';

// Same ceiling as a lawyer's credential documents.
export const MAX_CONSULTATION_ATTACHMENT_SIZE = 10 * 1024 * 1024;

// Every type detectMimeType can return: what a client or a lawyer needs to
// hand over during a consultation is a contract, a scan or a photo of a
// paper. A DOCX would need its own signature check and a converter to be
// viewable, which chat does not have (§3.2).
const EXTENSION_BY_MIME_TYPE: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const VIEW_URL_TTL_SECONDS = 5 * 60;

// Distinguishes these tokens from the other file tokens MinioService signs
// with the same secret (lawyer documents, AI chat attachments), so a token
// issued for one kind of file cannot be replayed against this route.
const TOKEN_PURPOSE = 'consultation-attachment';

// The files sent inside a consultation chat (phase2-data-model.md §3.2).
//
// Unlike the AI chat's attachments, which both sides of the pair must be
// able to open, these are NOT owned by whoever uploaded them: the AI chat
// decides access from the userId written into the object key, which only
// ever lets the uploader look back. Here the thread decides, so the check
// lives with the message — ConsultationMessagesService only hands out a
// URL to a participant of the conversation, and this service verifies the
// object is still referenced by a message before serving it.
@Injectable()
export class ConsultationAttachmentService {
  private readonly logger = new Logger(ConsultationAttachmentService.name);

  constructor(
    @InjectModel(ConsultationMessage.name)
    private readonly messages: Model<ConsultationMessage>,
    private readonly minio: MinioService,
    private readonly configService: ConfigService,
  ) {}

  // Uploads the file and returns the snapshot to store on the message. The
  // caller has already checked the sender may talk in this thread, so
  // there is no staging step: an object under this prefix always belongs
  // to a message.
  async store(
    conversationId: number,
    file: Express.Multer.File | undefined,
    fileName: string,
  ): Promise<MessageAttachment> {
    const mimeType = this.validate(file);
    const valid = file as Express.Multer.File;
    const objectKey = `${CONSULTATION_ATTACHMENT_PREFIX}${conversationId}/${randomUUID()}${EXTENSION_BY_MIME_TYPE[mimeType]}`;
    await this.minio.uploadBuffer({
      objectKey,
      buffer: valid.buffer,
      mimeType,
    });
    return { objectKey, fileName, mimeType, size: valid.size };
  }

  // Size and content checks; returns the MIME type the content actually
  // is, never the one the client declared.
  private validate(file: Express.Multer.File | undefined): string {
    if (!file) {
      throw new BadRequestException(t('validation.fileRequired'));
    }
    if (file.size === 0) {
      throw new BadRequestException(t('message.attachmentEmpty'));
    }
    if (file.size > MAX_CONSULTATION_ATTACHMENT_SIZE) {
      throw new BadRequestException(t('message.attachmentTooLarge'));
    }
    // Judged by the leading bytes, not the client-declared type — a
    // renamed HTML file would otherwise be stored and later opened by the
    // other side.
    const mimeType = detectMimeType(file.buffer);
    if (!mimeType) {
      throw new BadRequestException(t('message.attachmentTypeNotAllowed'));
    }
    return mimeType;
  }

  // A URL on the backend's own domain, the same arrangement as avatars and
  // lawyer documents: MinIO needs no public domain of its own. Only called
  // for a thread the viewer belongs to.
  viewUrl(objectKey: string): string {
    const token = this.minio.signFileAccessToken(
      { objectKey, purpose: TOKEN_PURPOSE },
      VIEW_URL_TTL_SECONDS,
    );
    const backendPublicUrl =
      this.configService.getOrThrow<string>('BACKEND_PUBLIC_URL');
    return `${backendPublicUrl}/conversations/attachments/raw-file?token=${token}`;
  }

  // Backs the public raw-file route. The token is the access check (that
  // route cannot read an Authorization header), so it is only trusted for
  // what it was signed for; the message is re-read so a file whose message
  // has gone — deleted by the retention cron — stops being served.
  async contentForToken(
    token: string,
  ): Promise<{ buffer: Buffer; contentType: string; fileName: string }> {
    let payload: { objectKey?: string; purpose?: string };
    try {
      payload = this.minio.verifyFileAccessToken(token);
    } catch {
      throw new ForbiddenException(t('message.invalidFileToken'));
    }
    if (
      payload.purpose !== TOKEN_PURPOSE ||
      !payload.objectKey?.startsWith(CONSULTATION_ATTACHMENT_PREFIX)
    ) {
      throw new ForbiddenException(t('message.invalidFileToken'));
    }
    const objectKey = payload.objectKey;
    const message = await this.messages
      .findOne({ 'attachments.objectKey': objectKey }, { attachments: 1 })
      .exec();
    const attachment = message?.attachments?.find(
      (candidate) => candidate.objectKey === objectKey,
    );
    if (!attachment) {
      throw new ForbiddenException(t('message.invalidFileToken'));
    }
    const buffer = await this.minio.getObjectBuffer(objectKey);
    return {
      buffer,
      contentType: attachment.mimeType,
      fileName: attachment.fileName,
    };
  }

  // Used by the retention cron before it deletes the messages themselves.
  // A file that is already gone is not an error: the point is that no
  // object outlives the message that pointed at it.
  async removeObjects(objectKeys: string[]): Promise<void> {
    for (const objectKey of objectKeys) {
      try {
        await this.minio.removeObject(objectKey);
      } catch (error) {
        this.logger.warn(
          `Could not delete attachment ${objectKey}: ${String(error)}`,
        );
      }
    }
  }
}
