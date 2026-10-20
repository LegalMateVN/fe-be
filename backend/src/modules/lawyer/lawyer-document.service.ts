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
import { detectMimeType } from 'src/common/file-signature';
import { t } from 'src/i18n/messages';
import { Repository } from 'typeorm';
import { MinioService } from '../minio/minio.service';
import { LawyerDocument } from './entities/lawyer-document.entity';
import { LawyerDocumentStatus, LawyerDocumentType } from './enums/lawyer.enums';
import { LawyerProfileService } from './lawyer-profile.service';
import { toDocumentResponse } from './lawyer.mapper';
import { canManageDocuments } from './lawyer-verification.rules';

// Private prefix: unlike avatars/, no bucket policy makes it public. Files
// are only reachable through signViewUrl's short-lived token.
export const LAWYER_DOCUMENT_PREFIX = 'lawyer-docs/';
export const MAX_LAWYER_DOCUMENT_SIZE = 10 * 1024 * 1024;

// Every type detectMimeType can return.
const EXTENSION_BY_MIME_TYPE: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};
const MAX_DOCUMENTS_PER_PROFILE = 10;
const MAX_PROPOSED_DOCUMENTS = 5;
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

  // Initial review flow: the profile's own documents, editable while it's a
  // draft or rejected.
  async upload(
    userId: number,
    type: LawyerDocumentType,
    file: Express.Multer.File | undefined,
  ): Promise<LawyerDocumentResponse> {
    const { valid, mimeType } = validateFile(file);
    const profile =
      await this.lawyerProfileService.findProfileByUserIdOrThrow(userId);
    if (!canManageDocuments(profile.verificationStatus)) {
      throw new ConflictException(t('lawyer.documentsLocked'));
    }
    const count = await this.documentRepository.countBy({
      lawyerProfileId: profile.id,
      status: LawyerDocumentStatus.ACTIVE,
    });
    if (count >= MAX_DOCUMENTS_PER_PROFILE) {
      throw new BadRequestException(
        t('lawyer.documentLimit', { max: MAX_DOCUMENTS_PER_PROFILE }),
      );
    }
    return this.store(profile.id, type, valid, mimeType, null);
  }

  // Credential update flow: a document proposed by a draft request. It
  // stays pending (off the profile) until an admin approves the request.
  async uploadProposed(
    profileId: number,
    requestId: number,
    type: LawyerDocumentType,
    file: Express.Multer.File | undefined,
  ): Promise<LawyerDocumentResponse> {
    const { valid, mimeType } = validateFile(file);
    const count = await this.documentRepository.countBy({
      proposedByRequestId: requestId,
      status: LawyerDocumentStatus.PENDING,
    });
    if (count >= MAX_PROPOSED_DOCUMENTS) {
      throw new BadRequestException(
        t('lawyer.documentLimit', { max: MAX_PROPOSED_DOCUMENTS }),
      );
    }
    return this.store(profileId, type, valid, mimeType, requestId);
  }

  async remove(userId: number, documentId: number): Promise<void> {
    const profile =
      await this.lawyerProfileService.findProfileByUserIdOrThrow(userId);
    if (!canManageDocuments(profile.verificationStatus)) {
      throw new ConflictException(t('lawyer.documentsLocked'));
    }
    const document = await this.documentRepository.findOneBy({
      id: documentId,
      lawyerProfileId: profile.id,
      status: LawyerDocumentStatus.ACTIVE,
    });
    if (!document) {
      throw new NotFoundException(t('lawyer.documentNotFound'));
    }
    await this.documentRepository.remove(document);
    await this.removeObjectsQuietly([document.objectKey]);
  }

  async removeProposed(requestId: number, documentId: number): Promise<void> {
    const document = await this.documentRepository.findOneBy({
      id: documentId,
      proposedByRequestId: requestId,
      status: LawyerDocumentStatus.PENDING,
    });
    if (!document) {
      throw new NotFoundException(t('lawyer.documentNotFound'));
    }
    await this.documentRepository.remove(document);
    await this.removeObjectsQuietly([document.objectKey]);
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

  private async store(
    profileId: number,
    type: LawyerDocumentType,
    file: Express.Multer.File,
    mimeType: string,
    proposedByRequestId: number | null,
  ): Promise<LawyerDocumentResponse> {
    const objectKey = `${LAWYER_DOCUMENT_PREFIX}${profileId}/${randomUUID()}${EXTENSION_BY_MIME_TYPE[mimeType]}`;
    await this.minioService.uploadBuffer({
      objectKey,
      buffer: file.buffer,
      mimeType,
    });

    try {
      const document = await this.documentRepository.save(
        this.documentRepository.create({
          lawyerProfileId: profileId,
          type,
          status: proposedByRequestId
            ? LawyerDocumentStatus.PENDING
            : LawyerDocumentStatus.ACTIVE,
          proposedByRequestId,
          objectKey,
          fileName: file.originalname,
          mimeType,
          size: file.size,
        }),
      );
      return toDocumentResponse(document);
    } catch (error) {
      await this.removeObjectsQuietly([objectKey]);
      throw error;
    }
  }

  // The DB rows are the source of truth; an orphaned object only wastes
  // space, so a MinIO failure here is logged rather than failing the
  // request. Also used after a credential update is rejected/cancelled.
  async removeObjectsQuietly(objectKeys: string[]): Promise<void> {
    for (const objectKey of objectKeys) {
      try {
        await this.minioService.removeObject(objectKey);
      } catch (error) {
        this.logger.warn(
          `Failed to remove lawyer document key=${objectKey}: ${error}`,
        );
      }
    }
  }
}

// Size and content checks shared by both upload paths; returns the file
// along with the MIME type detected from its content.
function validateFile(file: Express.Multer.File | undefined): {
  valid: Express.Multer.File;
  mimeType: string;
} {
  if (!file) {
    throw new BadRequestException(t('validation.fileRequired'));
  }
  if (file.size === 0) {
    throw new BadRequestException(t('lawyer.documentEmpty'));
  }
  if (file.size > MAX_LAWYER_DOCUMENT_SIZE) {
    throw new BadRequestException(t('lawyer.documentTooLarge'));
  }
  // Judged by the content, not the client-declared type — a renamed HTML
  // file would otherwise be stored and later served to an admin.
  const mimeType = detectMimeType(file.buffer);
  if (!mimeType) {
    throw new BadRequestException(t('lawyer.documentTypeNotAllowed'));
  }
  return { valid: file, mimeType };
}
