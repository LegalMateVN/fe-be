import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as Minio from 'minio';
import { Readable } from 'stream';

// The only prefix in the bucket with a public-read policy set (see
// onModuleInit) — an avatar isn't sensitive like a legal document, so it
// doesn't need a temporary presigned URL; it uses a plain fixed URL for
// simplicity/stability.
export const AVATAR_OBJECT_PREFIX = 'avatars/';

// Chat attachments are uploaded here RIGHT AT attach time (before knowing
// whether the user will actually hit send — see
// ChatAttachmentService.uploadAttachment). If sent successfully,
// ChatAttachmentService.commitAttachment moves it out of this prefix; if
// abandoned (never sent/tab closed), the object stays here forever —
// STAGING_LIFECYCLE_EXPIRATION_DAYS below (applied via setBucketLifecycle
// in onModuleInit) cleans it up automatically after X days, no separate
// cron job needed in the app.
export const CHAT_ATTACHMENT_STAGING_PREFIX = 'chat-attachments/staging/';
// Generous enough for a user to attach something and leave it a few days
// before sending — too short would clean up the file BEFORE they get to
// hit send (see the "expired" error in
// ChatAttachmentService.commitAttachment).
const STAGING_LIFECYCLE_EXPIRATION_DAYS = 2;

// Where an attachment gets moved to once its message is sent successfully
// (see ChatAttachmentService.commitAttachment) — OUTSIDE the
// CHAT_ATTACHMENT_STAGING_PREFIX scope, so the lifecycle rule above never
// touches it, no matter how long that message exists.
export const CHAT_ATTACHMENT_COMMITTED_PREFIX = 'chat-attachments/committed/';

// A file sent inside a consultation chat (phase2-data-model.md §3.2).
// Unlike a chat attachment there is no staging step: the upload and the
// message are one request (see ConsultationAttachmentService), so an
// object here always belongs to a message that exists. No lifecycle rule
// touches it — the message retention cron deletes these objects when the
// messages pointing at them go (§7).
export const CONSULTATION_ATTACHMENT_PREFIX = 'consultation-attachments/';

// A .docx file generated from an AI answer when the user clicks "Export
// to document" (see ChatMessageExportService.getExportUrl) — has NO
// "commit" step like a chat attachment, it's regenerated fresh every
// click, so an object here is never referenced long-term.
// EXPORT_LIFECYCLE_EXPIRATION_DAYS below cleans it up automatically, long
// enough for one download request/opening the Google Docs Viewer to
// finish.
export const CHAT_EXPORT_PREFIX = 'chat-exports/';
const EXPORT_LIFECYCLE_EXPIRATION_DAYS = 1;

@Injectable()
export class MinioService implements OnModuleInit {
  private readonly logger = new Logger(MinioService.name);
  private readonly internalClient: Minio.Client;
  private readonly bucketName: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {
    this.bucketName = this.configService.getOrThrow<string>('MINIO_BUCKET');

    const accessKey = this.configService.getOrThrow<string>('MINIO_ACCESS_KEY');
    const secretKey = this.configService.getOrThrow<string>('MINIO_SECRET_KEY');
    const region =
      this.configService.get<string>('MINIO_REGION') ?? 'us-east-1';

    // Only ONE internal client (via the container name on the Docker
    // network) — self-hosted MinIO has no ready-made public endpoint like
    // AWS S3, so there's no separate "public" client to sign presigned
    // URLs with anymore (see signFileAccessToken/getObjectContentType: the
    // Backend streams the bytes back itself through its own public
    // endpoint instead of handing the FE a raw MinIO URL).
    this.internalClient = new Minio.Client({
      endPoint: this.configService.getOrThrow<string>('MINIO_ENDPOINT'),
      port: Number(this.configService.getOrThrow<string>('MINIO_PORT')),
      useSSL: this.configService.get<string>('MINIO_USE_SSL') === 'true',
      accessKey,
      secretKey,
      region,
    });
  }

  async onModuleInit(): Promise<void> {
    const exists = await this.internalClient.bucketExists(this.bucketName);

    if (!exists) {
      await this.internalClient.makeBucket(this.bucketName);
      this.logger.log(`Created MinIO bucket=${this.bucketName}`);
    } else {
      this.logger.log(`MinIO bucket ready=${this.bucketName}`);
    }

    // Idempotent — re-setting the policy on every app startup has no side
    // effect (just overwrites it with the same content), ensuring the
    // bucket always has the correct policy even if someone accidentally
    // changed it by hand through the MinIO console.
    await this.internalClient.setBucketPolicy(
      this.bucketName,
      JSON.stringify({
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Principal: { AWS: ['*'] },
            Action: ['s3:GetObject'],
            Resource: [
              `arn:aws:s3:::${this.bucketName}/${AVATAR_OBJECT_PREFIX}*`,
            ],
          },
        ],
      }),
    );

    // Idempotent like the policy above — setBucketLifecycle OVERWRITES the
    // entire config (rules don't accumulate), so this sets exactly the
    // rules the app needs: auto-cleaning up junk at
    // CHAT_ATTACHMENT_STAGING_PREFIX (see the explanation on that
    // constant's declaration). If another rule is needed later, edit IT
    // HERE (the Rule list below) rather than calling setBucketLifecycle a
    // second time somewhere else — a later call would wipe out the
    // earlier rules.
    await this.internalClient.setBucketLifecycle(this.bucketName, {
      Rule: [
        {
          ID: 'expire-chat-attachment-staging',
          Status: 'Enabled',
          Prefix: CHAT_ATTACHMENT_STAGING_PREFIX,
          Expiration: { Days: STAGING_LIFECYCLE_EXPIRATION_DAYS },
        },
        {
          ID: 'expire-chat-exports',
          Status: 'Enabled',
          Prefix: CHAT_EXPORT_PREFIX,
          Expiration: { Days: EXPORT_LIFECYCLE_EXPIRATION_DAYS },
        },
      ],
    });
  }

  // Used to "commit" a file out of CHAT_ATTACHMENT_STAGING_PREFIX once the
  // message attaching it is sent successfully (see
  // ChatAttachmentService.commitAttachment) — move = copy to the
  // destination objectKey then delete the original, so the object no
  // longer sits within the prefix the lifecycle rule will age-delete.
  //
  // A source that no longer exists (already cleaned up by the lifecycle
  // rule for sitting too long WITHOUT being sent, or move accidentally
  // called twice) throws a real S3 error with code "NoSuchKey" — directly
  // tested against a running MinIO to confirm this exact code (not
  // guessed from S3 docs), the caller (ChatAttachmentService) catches this
  // error to tell the user "the file has expired" instead of a generic
  // system error.
  async moveObject(
    sourceObjectKey: string,
    destObjectKey: string,
  ): Promise<void> {
    await this.internalClient.copyObject(
      this.bucketName,
      destObjectKey,
      `/${this.bucketName}/${sourceObjectKey}`,
    );
    await this.removeObject(sourceObjectKey);
  }

  async uploadBuffer(params: {
    objectKey: string;
    buffer: Buffer;
    mimeType: string;
  }): Promise<void> {
    await this.internalClient.putObject(
      this.bucketName,
      params.objectKey,
      params.buffer,
      params.buffer.length,
      {
        'Content-Type': params.mimeType,
      },
    );

    this.logger.log(`Uploaded object to MinIO key=${params.objectKey}`);
  }

  // Used to permanently delete a soft-deleted document — unlike a soft
  // delete (which doesn't touch MinIO), this operation removes the object
  // from storage for good, it can never be restored afterward.
  async removeObject(objectKey: string): Promise<void> {
    await this.internalClient.removeObject(this.bucketName, objectKey);
    this.logger.log(`Removed object from MinIO key=${objectKey}`);
  }

  // Used before restoring a deleted document: the original file usually
  // still exists (a soft delete doesn't touch MinIO), but this still
  // double-checks to avoid a rare case (manual deletion, a bucket change,
  // etc.) silently failing the restore partway through instead of a clear
  // error up front.
  async objectExists(objectKey: string): Promise<boolean> {
    try {
      await this.internalClient.statObject(this.bucketName, objectKey);
      return true;
    } catch (error) {
      if ((error as { code?: string }).code === 'NotFound') {
        return false;
      }
      throw error;
    }
  }

  // Used to view a docx file right in the browser: the FE renders it
  // itself with docx-preview, so it needs the real bytes (fetched via
  // apiClient, which already carries the JWT), instead of a public
  // presigned URL like PDF/TXT — avoids having to configure CORS on MinIO
  // just to serve one file-viewing flow.
  async getObjectStream(objectKey: string): Promise<Readable> {
    return this.internalClient.getObject(this.bucketName, objectKey);
  }

  // Used when the whole byte content is needed in memory (e.g. handing it
  // to LibreOffice to convert to PDF) instead of streaming straight to
  // the HTTP response like getObjectStream.
  async getObjectBuffer(objectKey: string): Promise<Buffer> {
    const stream = await this.getObjectStream(objectKey);
    const chunks: Buffer[] = [];

    for await (const chunk of stream) {
      chunks.push(chunk as Buffer);
    }

    return Buffer.concat(chunks);
  }

  // Signs a token for the new public endpoints (documents/raw-file,
  // chats/attachments/raw-file, avatar) — this token is signed by the
  // BACKEND ITSELF (JWT, JWT_SECRET), not by MinIO, so the returned URL
  // points at the Backend's domain (already reachable via a reverse
  // proxy/real domain) instead of MinIO's domain/IP. Self-hosted MinIO has
  // no ready-made public endpoint like AWS S3 (s3.amazonaws.com), so it
  // can't just rely on a MinIO presigned URL the way S3 usually would —
  // the Backend has to stand in, "sign on its behalf", and stream the
  // bytes back itself (see each module's *-public.controller.ts).
  signFileAccessToken(
    payload: Record<string, unknown>,
    expirySeconds: number,
  ): string {
    return this.jwtService.sign(payload, { expiresIn: expirySeconds });
  }

  // Throws JsonWebTokenError/TokenExpiredError (from jsonwebtoken) if the
  // token's signature is wrong or it has expired — the caller catches it
  // and maps it to a context-appropriate 401/403.
  verifyFileAccessToken<T extends object>(token: string): T {
    return this.jwtService.verify<T>(token);
  }

  // Used by a public endpoint streaming back an object with no DB lookup
  // available (only an objectKey from a token, e.g. a chat attachment) —
  // Content-Type was already saved as object metadata at uploadBuffer()
  // time, read back via statObject instead of guessed from the file
  // extension.
  async getObjectContentType(objectKey: string): Promise<string | undefined> {
    const stat = await this.internalClient.statObject(
      this.bucketName,
      objectKey,
    );
    const metaData = stat.metaData as Record<string, string> | undefined;
    return metaData?.['content-type'];
  }
}
