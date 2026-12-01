import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { t } from '../../i18n/messages';
import { AiService } from '../ai/ai.service';
import { DocumentConversionService } from '../document/document-conversion.service';
import {
  CHAT_ATTACHMENT_COMMITTED_PREFIX,
  CHAT_ATTACHMENT_STAGING_PREFIX,
  MinioService,
} from '../minio/minio.service';
import { AttachmentDto } from './dto/create-message.dto';

// Of the ALLOWED_MIME_TYPES below, only DOCX has no ready-made viewing
// engine in the browser (unlike PDF/TXT/images) — it needs converting to
// PDF via DocumentConversionService (LibreOffice) before the FE can
// display it, exactly like DocumentModule does for ingested legal
// documents.
const DOCX_EXTENSION = '.docx';

// Text documents (reusing the exact 3 types DocumentModule already
// supports for ingestion — see document.service.ts) + common image types
// (Gemini reads these directly, no OCR — see
// ai/src/services/generation_service.py::_build_contents).
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
];

// Same threshold as DocumentModule — safely under Gemini's ~20MB inline
// data limit even after base64 encoding (+33%).
const MAX_FILE_SIZE = 10 * 1024 * 1024;

export interface ChatAttachmentMetadata {
  objectKey: string;
  fileName: string;
  mimeType: string;
  size: number;
  // The 3 fields below come from the resolve step RIGHT AFTER upload (see
  // AiService.resolveAttachment) — kept by the FE, sent verbatim at Send
  // time (CreateMessageDto.attachments[].extractedText) so the AI service
  // doesn't have to download+parse/OCR it again.
  extractedText: string | null;
  isImage: boolean;
  // An error READING THE CONTENT (a broken/unparseable file) — does NOT
  // block the attachment, only makes the FE show a mild warning on the
  // chip (unlike the mime/size validation errors above, which throw a
  // BadRequestException that blocks the upload entirely).
  error: string | null;
}

@Injectable()
export class ChatAttachmentService {
  constructor(
    private readonly minioService: MinioService,
    private readonly aiService: AiService,
    private readonly configService: ConfigService,
    private readonly documentConversionService: DocumentConversionService,
  ) {}

  // Uploads to Minio (the "staging" prefix — there may not be a real
  // session yet at this point, e.g. on the "new conversation" screen) +
  // resolves (downloads+parses/OCRs) IMMEDIATELY, without waiting for the
  // user to hit Send — see the "eager upload + resolve" plan. Does NOT
  // create a Document entity, does NOT call aiService.ingestDocument
  // (those two are reserved for an admin's official legal-document
  // ingestion, unrelated to a chat attachment). The returned metadata
  // only actually gets attached to a ChatMessage once the user hits send
  // (see CreateMessageDto.attachments) — if never sent, an orphaned
  // object on Minio is accepted in this v1 (no cleanup step).
  async uploadAttachment(
    userId: number,
    file: Express.Multer.File,
  ): Promise<ChatAttachmentMetadata> {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        'Only PDF, DOCX, TXT, or common image files are allowed',
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException('File size must not exceed 10MB');
    }

    const extension = extname(file.originalname).toLowerCase();
    const objectKey = `${CHAT_ATTACHMENT_STAGING_PREFIX}${userId}/${randomUUID()}${extension}`;

    await this.minioService.uploadBuffer({
      objectKey,
      buffer: file.buffer,
      mimeType: file.mimetype,
    });

    // An error at the resolve step (the AI service is down/network loss)
    // must NOT break the whole upload — the file has already made it to
    // Minio successfully, its content just isn't readable right away yet;
    // still treated as "ready" (the FE shows a mild warning), the user can
    // still send it, and the AI service will read it itself at that point
    // (a fallback, see AttachmentInput.resolved_text = null).
    let extractedText: string | null = null;
    let isImage = file.mimetype.startsWith('image/');
    let error: string | null = null;
    try {
      const resolved = await this.aiService.resolveAttachment(
        objectKey,
        file.originalname,
        file.mimetype,
      );
      extractedText = resolved.extracted_text;
      isImage = resolved.is_image;
      error = resolved.error;
    } catch (resolveError: unknown) {
      error =
        (resolveError instanceof Error && resolveError.message) ||
        'Could not read file content in advance';
    }

    return {
      objectKey,
      fileName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      extractedText,
      isImage,
      error,
    };
  }

  // Used to re-display an attached image/file in a chat bubble AFTER a
  // reload (at send time, the FE shows it via a local blob URL — see
  // chat-interface.tsx — but that blob doesn't survive a reload, only the
  // objectKey remains in history loaded from the BE). objectKey is always
  // shaped "<prefix>/{userId}/..." (staging if the message wasn't
  // finished sending yet when the FE calls this, committed if already
  // sent — see commitAttachments) — checking the prefix + userId is
  // enough to determine ownership, no DB lookup needed: each user can
  // only view back files they themselves uploaded, they can't guess
  // another user's objectKey (a random UUID).
  private assertOwnsObjectKey(userId: number, objectKey: string): void {
    // The file could still be in staging (not sent yet/being sent) or
    // already committed (sent successfully, see commitAttachments) —
    // accepts either location, as long as the userId in the path matches.
    const ownedPrefixes = [
      `${CHAT_ATTACHMENT_STAGING_PREFIX}${userId}/`,
      `${CHAT_ATTACHMENT_COMMITTED_PREFIX}${userId}/`,
    ];
    if (!ownedPrefixes.some((prefix) => objectKey.startsWith(prefix))) {
      throw new ForbiddenException('Not allowed to view this attachment');
    }
  }

  // Returns a URL pointing at the Backend's domain (not MinIO — see
  // MinioService.signFileAccessToken) so the FE can reopen an attached
  // file/image after a page reload, with no separate public domain
  // needed for MinIO.
  getViewUrl(userId: number, objectKey: string): string {
    if (!objectKey) {
      throw new BadRequestException('objectKey is required');
    }

    this.assertOwnsObjectKey(userId, objectKey);

    const token = this.minioService.signFileAccessToken({ objectKey }, 60 * 5);
    const backendPublicUrl =
      this.configService.getOrThrow<string>('BACKEND_PUBLIC_URL');

    return `${backendPublicUrl}/chats/attachments/raw-file?token=${token}`;
  }

  // Used by ChatAttachmentPublicController.getRawFile — the token only
  // confirms "someone had view permission for this objectKey at the time
  // getViewUrl was called", it doesn't re-authenticate the current
  // session (this route has no JwtAuthGuard, see the controller's
  // comment), so assertOwnsObjectKey is NOT called again here — the
  // token's signature + short expiry is already the only protection
  // layer needed, exactly like a MinIO presigned URL used to be.
  getObjectKeyForToken(token: string): string {
    try {
      return this.minioService.verifyFileAccessToken<{ objectKey: string }>(
        token,
      ).objectKey;
    } catch {
      throw new ForbiddenException('Invalid or expired token');
    }
  }

  // The same content as the raw-file link, for the signed-in owner (the
  // mobile app's GET /chats/attachments/content): downloaded through the
  // API, so no BACKEND_PUBLIC_URL link has to reach the phone.
  async getOwnedDisplayContent(
    userId: number,
    objectKey: string,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    if (!objectKey) {
      throw new BadRequestException('objectKey is required');
    }
    this.assertOwnsObjectKey(userId, objectKey);
    return this.getDisplayContent(objectKey);
  }

  // Used by ChatAttachmentPublicController.getRawFile — DOCX is converted
  // to PDF right at serving time (not cached back to MinIO like
  // DocumentModule's displayObjectKey, since this is a chat attachment
  // with no dedicated table to store the converted key) so the FE can
  // share PdfCitationViewer instead of docx-preview. Other types
  // (PDF/image/TXT) are returned as-is, with no conversion.
  async getDisplayContent(
    objectKey: string,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    if (extname(objectKey).toLowerCase() !== DOCX_EXTENSION) {
      const buffer = await this.minioService.getObjectBuffer(objectKey);
      const contentType =
        (await this.minioService.getObjectContentType(objectKey)) ??
        'application/octet-stream';
      return { buffer, contentType };
    }

    const original = await this.minioService.getObjectBuffer(objectKey);
    const pdfBuffer = await this.documentConversionService.convertToPdf(
      original,
      DOCX_EXTENSION,
    );
    return { buffer: pdfBuffer, contentType: 'application/pdf' };
  }

  // "Commits" a message's attachments RIGHT WHEN it's sent successfully —
  // moves each file out of CHAT_ATTACHMENT_STAGING_PREFIX (where the
  // lifecycle rule will age-delete it, see MinioService.onModuleInit) into
  // CHAT_ATTACHMENT_COMMITTED_PREFIX (permanent, never touched by the
  // lifecycle rule). This function MUST be called BEFORE saving the
  // ChatMessage and BEFORE calling the AI service for this turn — both of
  // those need the DESTINATION objectKey (already moved), not the
  // original staging objectKey (otherwise the AI service would fetch the
  // file at its old location, and once the lifecycle rule cleans up
  // staging, the image in old message history would break even though it
  // was sent successfully).
  //
  // An objectKey that doesn't belong to THIS SAME user's staging prefix is
  // rejected outright (ForbiddenException) — blocks a user from trying to
  // attach another user's objectKey (or an admin document under the
  // "documents/" prefix) to their own message.
  //
  // A source that no longer exists (cleaned up by the lifecycle rule for
  // sitting too long unsent) makes MinioService.moveObject throw a
  // "NoSuchKey" error code — caught here, reported as a
  // BadRequestException with a pre-translated message
  // (t('chat.attachmentExpired')) so the FE shows the correct "File ...
  // has expired, please resend" instead of a generic system error.
  async commitAttachments(
    userId: number,
    attachments: AttachmentDto[],
  ): Promise<AttachmentDto[]> {
    const ownPrefix = `${CHAT_ATTACHMENT_STAGING_PREFIX}${userId}/`;

    // Checks ownership + existence of ALL files BEFORE moving any of them
    // — one message can attach multiple files (up to
    // MAX_ATTACHMENTS_PER_MESSAGE); if moved sequentially and the 2nd-3rd
    // file turns out expired, the files already moved would become
    // orphaned in CHAT_ATTACHMENT_COMMITTED_PREFIX: referenced by no
    // message (since the whole request fails, the message never gets
    // saved), yet no longer cleaned up by the lifecycle rule either
    // (already outside the staging scope). Validating everything first
    // and then moving isn't 100% airtight (there's still a small gap
    // between the check and the actual move if two requests happen to
    // collide), but it significantly narrows this race compared to
    // moving files one at a time.
    for (const attachment of attachments) {
      if (!attachment.objectKey.startsWith(ownPrefix)) {
        throw new ForbiddenException('Not allowed to attach this file');
      }

      const exists = await this.minioService.objectExists(attachment.objectKey);
      if (!exists) {
        throw new BadRequestException(
          t('chat.attachmentExpired', { fileName: attachment.fileName }),
        );
      }
    }

    const committed: AttachmentDto[] = [];
    for (const attachment of attachments) {
      const destObjectKey =
        CHAT_ATTACHMENT_COMMITTED_PREFIX +
        attachment.objectKey.slice(CHAT_ATTACHMENT_STAGING_PREFIX.length);

      try {
        await this.minioService.moveObject(attachment.objectKey, destObjectKey);
      } catch (error: unknown) {
        if ((error as { code?: unknown } | null)?.code === 'NoSuchKey') {
          throw new BadRequestException(
            t('chat.attachmentExpired', { fileName: attachment.fileName }),
          );
        }
        throw error;
      }

      committed.push({ ...attachment, objectKey: destObjectKey });
    }

    return committed;
  }
}
