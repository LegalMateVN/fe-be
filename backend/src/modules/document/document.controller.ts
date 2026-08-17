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
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiExtraModels, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { DocumentService } from './document.service';
import { CreateDocumentDto } from './dtos/create-document.dto';
import { QueryDocumentDto } from './dtos/query-document.dto';
import { UpdateDocumentDto } from './dtos/update-document.dto';
import { Document } from './entities/document.entity';
import {
  ApiDeleteDocument,
  ApiGetDocuments,
  ApiGetDocumentViewUrl,
  ApiUpdateDocumentTitle,
  ApiUploadDocument,
} from './swagger/document.swagger';

@Controller('documents')
@ApiTags('Document')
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
    const documents = await this.documentService.findAll(query.search);

    return new ResponseData<Document[]>(
      documents,
      HttpStatus.OK,
      HttpMessage.OK,
    );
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
}
