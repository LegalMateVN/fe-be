import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiExtraModels, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { fixMulterFilenameEncoding } from 'src/common/multer-filename.util';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { Roles } from 'src/decorators/roles.decorator';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { DocumentService } from './document.service';
import { CreateDocumentDto } from './dtos/create-document.dto';
import { QueryDocumentDto } from './dtos/query-document.dto';
import { UpdateDocumentDto } from './dtos/update-document.dto';
import { Document } from './entities/document.entity';
import {
  ApiCancelDocumentIngestion,
  ApiDeleteDocument,
  ApiGetDocument,
  ApiGetDocumentContent,
  ApiGetDocumentDisplayContent,
  ApiGetDocumentNormalizedContent,
  ApiGetDocuments,
  ApiGetDocumentViewUrl,
  ApiPermanentlyDeleteDocument,
  ApiRestoreDocument,
  ApiUpdateDocumentTitle,
  ApiUploadDocument,
} from './swagger/document.swagger';

// Managing legal documents (upload/update/delete/restore/list) is an
// Admin concern — the whole controller requires the Admin role by
// default. The read-only endpoints for viewing the source document
// (findOne, view-url, content) are reopened for regular users via the
// method-level @Roles below, serving the "click a citation source in the
// chat" flow that opens the right document.
@Controller('documents')
@ApiTags('Document')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
@ApiExtraModels(CreateDocumentDto, QueryDocumentDto, UpdateDocumentDto)
export class DocumentController {
  constructor(private readonly documentService: DocumentService) {}

  @Post()
  @ApiUploadDocument()
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
    }),
  )
  async uploadDocument(
    @Body() createDocumentDto: CreateDocumentDto,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<ResponseData<Document>> {
    // Multer/busboy mangles non-ASCII filenames (see
    // fixMulterFilenameEncoding) — corrected in place before it reaches
    // the service, which stores it as Document.originalFileName.
    file.originalname = fixMulterFilenameEncoding(file.originalname);

    const document = await this.documentService.uploadDocument(
      createDocumentDto,
      file,
    );

    return new ResponseData<Document>(
      document,
      HttpStatus.CREATED,
      HttpMessage.CREATED,
    );
  }

  @Get()
  @ApiGetDocuments()
  async findAll(
    @Query() query: QueryDocumentDto,
  ): Promise<ResponseData<Document[]>> {
    const { items, meta } = await this.documentService.findAll(query);

    return new ResponseData<Document[]>(
      items,
      HttpStatus.OK,
      HttpMessage.OK,
      meta,
    );
  }

  // Declared BEFORE ':id' for clarity, though not strictly required —
  // 'slug' is a literal segment, so it never collides with the ':id'
  // (numeric) route regardless of declaration order.
  @Get('slug/:slug')
  @Roles(Role.USER, Role.ADMIN)
  @ApiGetDocument()
  async findOneBySlug(
    @Param('slug') slug: string,
  ): Promise<ResponseData<Document>> {
    const document = await this.documentService.findOneBySlug(slug);

    if (!document) {
      throw new NotFoundException(
        new ResponseData<Document>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }

    return new ResponseData<Document>(document, HttpStatus.OK, HttpMessage.OK);
  }

  @Get(':id')
  @Roles(Role.USER, Role.ADMIN)
  @ApiGetDocument()
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<Document>> {
    const document = await this.documentService.findOne(id);

    if (!document) {
      throw new NotFoundException(
        new ResponseData<Document>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }

    return new ResponseData<Document>(document, HttpStatus.OK, HttpMessage.OK);
  }

  @Get(':id/view-url')
  @Roles(Role.USER, Role.ADMIN)
  @ApiGetDocumentViewUrl()
  async getViewUrl(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<{ url: string; expiresInSeconds: number }>> {
    // 60 minutes (not 5 minutes like before) — this URL also gets wrapped
    // by app/admin/documents/[id]/view/page.tsx through the Google Docs
    // Viewer (`docs.google.com/viewer?url=...`) for DOCX: the user's
    // BROWSER isn't what fetches this URL, Google's SERVER is, at some
    // uncontrolled point after the token is signed (network delay,
    // Google's crawl queue, or Google re-validating while the user stays
    // on the page a while) — 5 minutes used to be short enough to expire
    // before Google got around to fetching, making /raw-file return 403
    // and Google fall back to offering a download instead of displaying it
    // (the exact "Save As" symptom instead of viewing). The flow that
    // opens directly via window.open() (PDF/TXT, see
    // admin/documents/page.tsx) is unaffected by raising this expiry — the
    // browser fetches it immediately regardless of a long or short TTL.
    const expiresInSeconds = 60 * 60;

    const url = await this.documentService.getViewUrl(id, expiresInSeconds);

    if (!url) {
      throw new NotFoundException(
        new ResponseData<null>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }

    return new ResponseData<{ url: string; expiresInSeconds: number }>(
      {
        url,
        expiresInSeconds,
      },
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Get(':id/content')
  @Roles(Role.USER, Role.ADMIN)
  @ApiGetDocumentContent()
  async getContent(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ): Promise<void> {
    const document = await this.documentService.findOne(id);

    if (!document) {
      throw new NotFoundException(
        new ResponseData<Document>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }

    const stream = await this.documentService.getContentStream(
      document.objectKey,
    );

    res.setHeader('Content-Type', document.mimeType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(document.originalFileName)}`,
    );
    stream.pipe(res);
  }

  @Get(':id/display-content')
  @Roles(Role.USER, Role.ADMIN)
  @ApiGetDocumentDisplayContent()
  async getDisplayContent(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ): Promise<void> {
    const document = await this.documentService.findOne(id);

    if (!document) {
      throw new NotFoundException(
        new ResponseData<Document>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }

    const stream = await this.documentService.getDisplayContentStream(document);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(document.originalFileName)}`,
    );
    stream.pipe(res);
  }

  @Get(':id/normalized-content')
  @Roles(Role.USER, Role.ADMIN)
  @ApiGetDocumentNormalizedContent()
  async getNormalizedContent(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ): Promise<void> {
    const document = await this.documentService.findOne(id);

    if (!document) {
      throw new NotFoundException(
        new ResponseData<Document>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }

    const stream =
      await this.documentService.getNormalizedContentStream(document);

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    stream.pipe(res);
  }

  @Patch(':id')
  @ApiUpdateDocumentTitle()
  async updateDocument(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateDocumentDto: UpdateDocumentDto,
  ): Promise<ResponseData<Document>> {
    const document = await this.documentService.updateDocument(
      id,
      updateDocumentDto,
    );

    if (!document) {
      throw new NotFoundException(
        new ResponseData<Document>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }

    return new ResponseData<Document>(document, HttpStatus.OK, HttpMessage.OK);
  }

  @Delete(':id')
  @ApiDeleteDocument()
  async softDelete(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<Document>> {
    const document = await this.documentService.softDelete(id);

    if (!document) {
      throw new NotFoundException(
        new ResponseData<Document>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }

    return new ResponseData<Document>(document, HttpStatus.OK, HttpMessage.OK);
  }

  @Delete(':id/permanent')
  @ApiPermanentlyDeleteDocument()
  async permanentlyDelete(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<null>> {
    const document = await this.documentService.permanentlyDelete(id);

    if (!document) {
      throw new NotFoundException(
        new ResponseData<Document>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }

    return new ResponseData<null>(null, HttpStatus.OK, HttpMessage.OK);
  }

  @Patch(':id/restore')
  @ApiRestoreDocument()
  async restore(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<Document>> {
    const document = await this.documentService.restore(id);

    if (!document) {
      throw new NotFoundException(
        new ResponseData<Document>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }

    return new ResponseData<Document>(document, HttpStatus.OK, HttpMessage.OK);
  }

  @Patch(':id/cancel-ingestion')
  @ApiCancelDocumentIngestion()
  async cancelIngestion(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<Document>> {
    const document = await this.documentService.requestCancelIngestion(id);

    if (!document) {
      throw new NotFoundException(
        new ResponseData<Document>(
          null,
          HttpStatus.NOT_FOUND,
          HttpMessage.NOT_FOUND,
        ),
      );
    }

    return new ResponseData<Document>(document, HttpStatus.OK, HttpMessage.OK);
  }
}
