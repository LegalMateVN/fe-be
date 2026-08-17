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
      summary: 'Get all legal documents',
      description: 'Retrieve all non-deleted legal documents.',
    }),
    ApiQuery({
      name: 'search',
      required: false,
      type: String,
      example: 'dan su',
      description: 'Search documents by title.',
    }),
    ApiOkResponse({ description: 'Documents retrieved successfully' }),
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

export function ApiUpdateDocumentTitle() {
  return applyDecorators(
    ApiOperation({
      summary: 'Update document title',
      description: 'Update the display title of a legal document.',
    }),
    ApiParam({
      name: 'id',
      type: Number,
      example: 1,
      description: 'Document ID',
    }),
    ApiBody({ type: UpdateDocumentDto }),
    ApiOkResponse({ description: 'Document title updated successfully' }),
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
