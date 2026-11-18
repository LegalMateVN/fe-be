import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { UpdateDocumentDto } from '../dtos/update-document.dto';

export function ApiUploadDocument() {
  return applyDecorators(
    ApiOperation({
      summary: 'Upload a legal document',
      description:
        'Upload a PDF, DOCX, or TXT legal document to MinIO and save metadata to PostgreSQL.',
    }),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: {
        type: 'object',
        required: ['title', 'file'],
        properties: {
          title: {
            type: 'string',
            example: 'Bo luat Dan su 2015',
            maxLength: 255,
          },
          file: {
            type: 'string',
            format: 'binary',
            description: 'PDF, DOCX, or TXT file. Maximum size: 10MB.',
          },
          documentNumber: { type: 'string', example: '45/2013/QH13' },
          issuedDate: { type: 'string', format: 'date' },
          effectiveDate: { type: 'string', format: 'date' },
          expiredDate: { type: 'string', format: 'date' },
          validityStatus: {
            type: 'string',
            enum: ['in_force', 'expired', 'partially_expired'],
            default: 'in_force',
          },
          replacedBy: { type: 'string' },
        },
      },
    }),
    ApiCreatedResponse({ description: 'Document uploaded successfully' }),
    ApiBadRequestResponse({ description: 'Invalid title or file upload' }),
  );
}

export function ApiGetDocuments() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get legal documents (paginated)',
      description: 'Retrieve non-deleted legal documents, one page at a time.',
    }),
    ApiQuery({
      name: 'page',
      required: false,
      type: Number,
      example: 1,
      description: 'Page number (1-based)',
    }),
    ApiQuery({
      name: 'limit',
      required: false,
      type: Number,
      example: 10,
      description: 'Items per page',
    }),
    ApiQuery({
      name: 'search',
      required: false,
      type: String,
      example: 'dan su',
      description: 'Search documents by title (accent-insensitive).',
    }),
    ApiQuery({
      name: 'status',
      required: false,
      type: String,
      description: 'Filter by ingestion status',
    }),
    ApiQuery({
      name: 'fileType',
      required: false,
      type: String,
      description: 'Filter by file type: PDF, DOCX, or TXT',
    }),
    ApiQuery({
      name: 'deletedFilter',
      required: false,
      type: String,
      description:
        'Filter by soft-delete state: active or deleted. Omit to show both.',
    }),
    ApiQuery({
      name: 'sortBy',
      required: false,
      type: String,
      description: 'Sort column: title, originalFileName, size, or uploadedAt',
    }),
    ApiQuery({
      name: 'sortOrder',
      required: false,
      type: String,
      description: 'Sort direction: ASC or DESC',
    }),
    ApiOkResponse({ description: 'Documents retrieved successfully' }),
  );
}

export function ApiGetDocument() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a document by id',
      description:
        'Used by the frontend to poll ingestionStatus while a document is being processed.',
    }),
    ApiParam({
      name: 'id',
      type: Number,
      example: 1,
      description: 'Document ID',
    }),
    ApiOkResponse({ description: 'Document retrieved successfully' }),
    ApiNotFoundResponse({ description: 'Document not found' }),
  );
}

export function ApiGetDocumentViewUrl() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get document view URL',
      description:
        'Generate a temporary presigned URL for viewing or downloading a document from MinIO.',
    }),
    ApiParam({
      name: 'id',
      type: Number,
      example: 1,
      description: 'Document ID',
    }),
    ApiOkResponse({ description: 'Document view URL generated successfully' }),
    ApiNotFoundResponse({ description: 'Document not found' }),
  );
}

export function ApiGetDocumentContent() {
  return applyDecorators(
    ApiOperation({
      summary: 'Stream the raw file bytes of a document',
      description:
        'Used by the frontend to render DOCX files in-browser (docx-preview) without exposing a public MinIO URL. PDF/TXT viewing still uses the presigned view-url endpoint since browsers render those natively.',
    }),
    ApiParam({
      name: 'id',
      type: Number,
      example: 1,
      description: 'Document ID',
    }),
    ApiOkResponse({ description: 'Raw file bytes streamed successfully' }),
    ApiNotFoundResponse({ description: 'Document not found' }),
  );
}

export function ApiGetDocumentDisplayContent() {
  return applyDecorators(
    ApiOperation({
      summary: 'Stream the display PDF of a document',
      description:
        'Streams a PDF version of the document for the citation panel in chat. PDF originals are streamed as-is; DOCX/TXT documents are converted to PDF via LibreOffice once at upload time (converted on demand here for documents uploaded before this existed), so the frontend only needs a single PDF viewer for every file type.',
    }),
    ApiParam({
      name: 'id',
      type: Number,
      example: 1,
      description: 'Document ID',
    }),
    ApiOkResponse({ description: 'Display PDF streamed successfully' }),
    ApiNotFoundResponse({ description: 'Document not found' }),
  );
}

export function ApiGetDocumentNormalizedContent() {
  return applyDecorators(
    ApiOperation({
      summary: 'Stream the normalized text of a document',
      description:
        'Streams the plain-text version of the document produced by the AI service normalizer, right before it gets split into chunks and embedded. Only available once the document has been ingested at least once.',
    }),
    ApiParam({
      name: 'id',
      type: Number,
      example: 1,
      description: 'Document ID',
    }),
    ApiOkResponse({ description: 'Normalized text streamed successfully' }),
    ApiNotFoundResponse({
      description: 'Document not found or normalized text not yet available',
    }),
  );
}

export function ApiUpdateDocumentTitle() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update document title and validity',
      description:
        'Update the display title and/or validity (number, dates, status, replaced by) of a legal document. Only the fields sent change; the AI chunk metadata is updated too, without re-ingesting.',
    }),
    ApiParam({
      name: 'id',
      type: Number,
      example: 1,
      description: 'Document ID',
    }),
    ApiBody({ type: UpdateDocumentDto }),
    ApiOkResponse({ description: 'Document updated successfully' }),
    ApiBadRequestResponse({ description: 'Invalid update payload' }),
    ApiNotFoundResponse({ description: 'Document not found' }),
  );
}

export function ApiDeleteDocument() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete a document',
      description: 'Soft delete a legal document by ID.',
    }),
    ApiParam({
      name: 'id',
      type: Number,
      example: 1,
      description: 'Document ID',
    }),
    ApiOkResponse({ description: 'Document deleted successfully' }),
    ApiNotFoundResponse({ description: 'Document not found' }),
  );
}

export function ApiPermanentlyDeleteDocument() {
  return applyDecorators(
    ApiOperation({
      summary: 'Permanently delete a document',
      description:
        'Irreversibly deletes a document that has already been soft-deleted: removes the DB row and purges the original file (and normalized text, if any) from MinIO. Only allowed for documents currently soft-deleted.',
    }),
    ApiParam({
      name: 'id',
      type: Number,
      example: 1,
      description: 'Document ID',
    }),
    ApiOkResponse({ description: 'Document permanently deleted successfully' }),
    ApiNotFoundResponse({ description: 'Soft-deleted document not found' }),
  );
}

export function ApiRestoreDocument() {
  return applyDecorators(
    ApiOperation({
      summary: 'Restore a soft-deleted document',
      description:
        'Un-deletes the document and re-runs chunking/embedding from the original file in MinIO, since deleting a document also purges its chunks from the AI service.',
    }),
    ApiParam({
      name: 'id',
      type: Number,
      example: 1,
      description: 'Document ID',
    }),
    ApiOkResponse({ description: 'Document restore started successfully' }),
    ApiNotFoundResponse({ description: 'Deleted document not found' }),
    ApiBadRequestResponse({
      description: 'Original file no longer exists in storage',
    }),
  );
}

export function ApiCancelDocumentIngestion() {
  return applyDecorators(
    ApiOperation({
      summary: 'Cancel an in-progress ingestion',
      description:
        'Requests cancellation of the chunking/embedding job currently running for this document. Cooperative: the AI service checks the flag between chunks and stops on its own, so cancellation is not instant.',
    }),
    ApiParam({
      name: 'id',
      type: Number,
      example: 1,
      description: 'Document ID',
    }),
    ApiOkResponse({ description: 'Cancellation requested successfully' }),
    ApiNotFoundResponse({
      description: 'Document not found or not currently processing',
    }),
  );
}
