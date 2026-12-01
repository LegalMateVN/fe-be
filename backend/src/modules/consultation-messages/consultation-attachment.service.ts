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
import { detectAudioMimeType, detectMimeType } from 'src/common/file-signature';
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

// A voice clip (detectAudioMimeType). Smaller than a document: five
// minutes of Opus or AAC at speech bitrates is well under this.
const EXTENSION_BY_AUDIO_TYPE: Record<string, string> = {
  'audio/webm': '.webm',
  'audio/ogg': '.ogg',
  'audio/mp4': '.m4a',
  'audio/wav': '.wav',
  'audio/mpeg': '.mp3',
};
export const MAX_VOICE_DURATION_MS = 5 * 60_000;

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

  // A voice clip: the same checks, against audio signatures instead, and
  // its length kept on the snapshot so the bubble can show it before the
  // file is fetched (a MediaRecorder WebM carries no duration header).
  async storeVoice(
    conversationId: number,
    file: Express.Multer.File | undefined,
    durationMs: number,
    waveform: number[] | null = null,
  ): Promise<MessageAttachment> {
    const mimeType = this.validate(
      file,
      detectAudioMimeType,
      'message.voiceTypeNotAllowed',
    );
    const valid = file as Express.Multer.File;
    if (
      !Number.isFinite(durationMs) ||
      durationMs < 1 ||
      durationMs > MAX_VOICE_DURATION_MS
    ) {
      throw new BadRequestException(t('message.voiceDurationInvalid'));
    }
    const extension = EXTENSION_BY_AUDIO_TYPE[mimeType];
    const objectKey = `${CONSULTATION_ATTACHMENT_PREFIX}${conversationId}/${randomUUID()}${extension}`;
    await this.minio.uploadBuffer({
      objectKey,
      buffer: valid.buffer,
      mimeType,
    });
    return {
      objectKey,
      fileName: `voice${extension}`,
      mimeType,
      size: valid.size,
      durationMs: Math.round(durationMs),
      waveform,
    };
  }

  // Size and content checks; returns the MIME type the content actually
  // is, never the one the client declared.
  private validate(
    file: Express.Multer.File | undefined,
    detect: (buffer: Buffer) => string | null = detectMimeType,
    typeError:
      | 'message.attachmentTypeNotAllowed'
      | 'message.voiceTypeNotAllowed' = 'message.attachmentTypeNotAllowed',
  ): string {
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
    const mimeType = detect(file.buffer);
    if (!mimeType) {
      throw new BadRequestException(t(typeError));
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
      .findOne(
        { 'attachments.objectKey': objectKey },
        { attachments: 1, recalledAt: 1 },
      )
      .exec();
    // A recalled message's files stop being served at once, even on a
    // link minted a minute before the recall.
    const attachment = message?.recalledAt
      ? undefined
      : message?.attachments?.find(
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
