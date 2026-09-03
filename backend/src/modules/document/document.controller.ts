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
  ApiGetDocuments,
  ApiGetDocumentViewUrl,
  ApiRestoreDocument,
  ApiUpdateDocumentTitle,
  ApiUploadDocument,
} from './swagger/document.swagger';

// Quản lý tài liệu luật là nghiệp vụ của Admin (theo yêu cầu chức năng gốc:
// chỉ Admin được tải lên/cập nhật/xóa tài liệu) — guard áp dụng cho toàn bộ
// controller, không có endpoint nào public.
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

  @Get(':id')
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
  @ApiGetDocumentViewUrl()
  async getViewUrl(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<{ url: string; expiresInSeconds: number }>> {
    const expiresInSeconds = 60 * 5;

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
