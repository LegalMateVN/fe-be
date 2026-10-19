import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { t } from 'src/i18n/messages';
import { Repository } from 'typeorm';
import { MinioService } from '../minio/minio.service';
import { LawyerDocument } from './entities/lawyer-document.entity';
import { LawyerDocumentType } from './enums/lawyer.enums';
import { LawyerProfileService } from './lawyer-profile.service';
import { toDocumentResponse } from './lawyer.mapper';
import { canManageDocuments } from './lawyer-verification.rules';

// Private prefix: unlike avatars/, no bucket policy makes it public. Files
// are only reachable through signViewUrl's short-lived token.
export const LAWYER_DOCUMENT_PREFIX = 'lawyer-docs/';
export const MAX_LAWYER_DOCUMENT_SIZE = 10 * 1024 * 1024;

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
];
const MAX_DOCUMENTS_PER_PROFILE = 10;
const VIEW_URL_TTL_SECONDS = 5 * 60;
// Distinguishes these tokens from the other file tokens MinioService signs
// with the same secret (chat attachments, documents), so a token issued for
// one kind of file can't be replayed against this route.
const TOKEN_PURPOSE = 'lawyer-document';

export type LawyerDocumentResponse = ReturnType<typeof toDocumentResponse>;

@Injectable()
export class LawyerDocumentService {
  private readonly logger = new Logger(LawyerDocumentService.name);

  constructor(
    @InjectRepository(LawyerDocument)
    private readonly documentRepository: Repository<LawyerDocument>,
    private readonly lawyerProfileService: LawyerProfileService,
    private readonly minioService: MinioService,
    private readonly configService: ConfigService,
  ) {}

  async upload(
    userId: number,
    type: LawyerDocumentType,
    file: Express.Multer.File | undefined,
  ): Promise<LawyerDocumentResponse> {
    if (!file) {
      throw new BadRequestException(t('validation.fileRequired'));
    }
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(t('lawyer.documentTypeNotAllowed'));
    }
    if (file.size > MAX_LAWYER_DOCUMENT_SIZE) {
      throw new BadRequestException(t('lawyer.documentTooLarge'));
    }

    const profile =
      await this.lawyerProfileService.findProfileByUserIdOrThrow(userId);
    if (!canManageDocuments(profile.verificationStatus)) {
      throw new ConflictException(t('lawyer.documentsLocked'));
    }
    const count = await this.documentRepository.countBy({
      lawyerProfileId: profile.id,
    });
    if (count >= MAX_DOCUMENTS_PER_PROFILE) {
      throw new BadRequestException(
        t('lawyer.documentLimit', { max: MAX_DOCUMENTS_PER_PROFILE }),
      );
    }

    const extension = extname(file.originalname).toLowerCase();
    const objectKey = `${LAWYER_DOCUMENT_PREFIX}${profile.id}/${randomUUID()}${extension}`;
    await this.minioService.uploadBuffer({
      objectKey,
      buffer: file.buffer,
      mimeType: file.mimetype,
    });

    try {
      const document = await this.documentRepository.save(
        this.documentRepository.create({
          lawyerProfileId: profile.id,
          type,
          objectKey,
          fileName: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
        }),
      );
      return toDocumentResponse(document);
    } catch (error) {
      await this.removeObjectQuietly(objectKey);
      throw error;
    }
  }

  async remove(userId: number, documentId: number): Promise<void> {
    const profile =
      await this.lawyerProfileService.findProfileByUserIdOrThrow(userId);
    if (!canManageDocuments(profile.verificationStatus)) {
      throw new ConflictException(t('lawyer.documentsLocked'));
    }
    const document = await this.findDocumentOrThrow(documentId, profile.id);

    await this.documentRepository.remove(document);
    await this.removeObjectQuietly(document.objectKey);
  }

  async getViewUrlForLawyer(
    userId: number,
    documentId: number,
  ): Promise<string> {
    const profile =
      await this.lawyerProfileService.findProfileByUserIdOrThrow(userId);
    const document = await this.findDocumentOrThrow(documentId, profile.id);
    return this.signViewUrl(document);
  }

  async getViewUrlForAdmin(
    profileId: number,
    documentId: number,
  ): Promise<string> {
    const document = await this.findDocumentOrThrow(documentId, profileId);
    return this.signViewUrl(document);
  }

  // Backs the public raw-file route. Re-reads the row so a document deleted
  // after its URL was issued stops being served.
  async getContentForToken(
    token: string,
  ): Promise<{ buffer: Buffer; contentType: string; fileName: string }> {
    let payload: { objectKey?: string; purpose?: string };
    try {
      payload = this.minioService.verifyFileAccessToken(token);
    } catch {
      throw new ForbiddenException(t('lawyer.invalidFileToken'));
    }
    if (
      payload.purpose !== TOKEN_PURPOSE ||
      !payload.objectKey?.startsWith(LAWYER_DOCUMENT_PREFIX)
    ) {
      throw new ForbiddenException(t('lawyer.invalidFileToken'));
    }

    const document = await this.documentRepository.findOneBy({
      objectKey: payload.objectKey,
    });
    if (!document) {
      throw new NotFoundException(t('lawyer.documentNotFound'));
    }
    const buffer = await this.minioService.getObjectBuffer(document.objectKey);
    return {
      buffer,
      contentType: document.mimeType,
      fileName: document.fileName,
    };
  }

  private signViewUrl(document: LawyerDocument): string {
    const token = this.minioService.signFileAccessToken(
      { objectKey: document.objectKey, purpose: TOKEN_PURPOSE },
      VIEW_URL_TTL_SECONDS,
    );
    const backendPublicUrl =
      this.configService.getOrThrow<string>('BACKEND_PUBLIC_URL');
    return `${backendPublicUrl}/lawyers/documents/raw-file?token=${token}`;
  }

  private async findDocumentOrThrow(
    documentId: number,
    profileId: number,
  ): Promise<LawyerDocument> {
    const document = await this.documentRepository.findOneBy({
      id: documentId,
      lawyerProfileId: profileId,
    });
    if (!document) {
      throw new NotFoundException(t('lawyer.documentNotFound'));
    }
    return document;
  }

  // The DB row is the source of truth; an orphaned object only wastes space,
  // so a MinIO failure here is logged rather than failing the request.
  private async removeObjectQuietly(objectKey: string): Promise<void> {
    try {
      await this.minioService.removeObject(objectKey);
    } catch (error) {
      this.logger.warn(
        `Failed to remove lawyer document key=${objectKey}: ${error}`,
      );
    }
  }
}
