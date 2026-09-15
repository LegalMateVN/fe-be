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

// Quản lý tài liệu luật (tải lên/cập nhật/xóa/khôi phục/danh sách) là nghiệp
// vụ của Admin — mặc định cả controller yêu cầu role Admin. Riêng các
// endpoint đọc để xem tài liệu gốc (findOne, view-url, content) được mở lại
// cho user thường ở method-level @Roles bên dưới, phục vụ việc bấm vào nguồn
// trích dẫn trong khung chat để mở đúng tài liệu.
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

  // Đặt TRƯỚC ':id' về mặt khai báo cho rõ ý, dù không bắt buộc — 'slug' là
  // literal segment nên không đụng route ':id' (số) dù đứng trước hay sau.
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
    // 60 phút (không phải 5 phút như trước) — URL này còn được
    // app/admin/documents/[id]/view/page.tsx bọc qua Google Docs Viewer
    // (`docs.google.com/viewer?url=...`) cho DOCX: TRÌNH DUYỆT của người
    // dùng không phải bên fetch URL này, mà là SERVER của Google, ở 1 thời
    // điểm không kiểm soát được sau khi token được ký (độ trễ mạng, hàng đợi
    // crawl của Google, hoặc Google re-validate lại khi người dùng ở lại
    // trang lâu) — 5 phút từng đủ ngắn để hết hạn trước khi Google kịp fetch,
    // khiến /raw-file trả 403 và Google fallback sang mời tải file thay vì
    // hiển thị (đúng hiện tượng "Save As" thay vì xem được). Flow mở trực
    // tiếp bằng window.open() (PDF/TXT, xem admin/documents/page.tsx) không
    // bị ảnh hưởng bởi việc tăng hạn này — trình duyệt fetch ngay lập tức bất
    // kể TTL dài hay ngắn.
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
      `inline; filename="${encodeURIComponent(document.originalFileName)}"`,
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
      `inline; filename="${encodeURIComponent(document.originalFileName)}"`,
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
  async updateTitle(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateDocumentDto: UpdateDocumentDto,
  ): Promise<ResponseData<Document>> {
    const document = await this.documentService.updateTitle(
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
