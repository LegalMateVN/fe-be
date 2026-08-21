import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ChatSessionService } from './chat-session.service';
import { CreateSessionDto } from './dto/create-session.dto';
import { ReorderSessionDto } from './dto/reorder-session.dto';
import { UpdateSessionDto } from './dto/update-session.dto';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';

@ApiTags('Quản lý Chat Sessions')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@Controller('chats/sessions')
export class ChatSessionController {
  constructor(private readonly chatSessionService: ChatSessionService) {}

  @Post()
  @ApiOperation({ summary: 'Tạo một phiên chat mới' })
  async createSession(@CurrentUser() user: any, @Body() dto: CreateSessionDto) {
    try {
      const data = await this.chatSessionService.createSession(
        user.id,
        dto.title,
      );
      return new ResponseData(data, HttpStatus.CREATED, HttpMessage.CREATED);
    } catch (error) {
      return new ResponseData(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        HttpMessage.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get()
  @ApiOperation({
    summary: 'Lấy danh sách các phiên chat của User đang đăng nhập',
  })
  async getUserSessions(@CurrentUser() user: any) {
    try {
      const data = await this.chatSessionService.getUserSessions(user.id);
      return new ResponseData(data, HttpStatus.OK, HttpMessage.OK);
    } catch (error) {
      return new ResponseData(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        HttpMessage.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Đổi tên và/hoặc ghim/bỏ ghim một phiên chat' })
  async updateSession(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: UpdateSessionDto,
  ) {
    try {
      const data = await this.chatSessionService.updateSession(+id, user.id, {
        title: dto.title,
        isPinned: dto.isPinned,
      });
      return new ResponseData(data, HttpStatus.OK, HttpMessage.OK);
    } catch (error: any) {
      const status = error.status || HttpStatus.INTERNAL_SERVER_ERROR;
      return new ResponseData(
        null,
        status,
        error.message || HttpMessage.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Patch(':id/reorder')
  @ApiOperation({
    summary: 'Kéo-thả sắp xếp lại vị trí một phiên chat trong sidebar',
  })
  async reorderSession(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: ReorderSessionDto,
  ) {
    try {
      const data = await this.chatSessionService.reorderSession(
        +id,
        user.id,
        dto.prevSessionId ?? null,
        dto.nextSessionId ?? null,
      );
      return new ResponseData(data, HttpStatus.OK, HttpMessage.OK);
    } catch (error: any) {
      const status = error.status || HttpStatus.INTERNAL_SERVER_ERROR;
      return new ResponseData(
        null,
        status,
        error.message || HttpMessage.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xoá một phiên chat và toàn bộ tin nhắn của nó' })
  async deleteSession(@CurrentUser() user: any, @Param('id') id: string) {
    try {
      await this.chatSessionService.deleteSession(+id, user.id);
      return new ResponseData(null, HttpStatus.OK, HttpMessage.OK);
    } catch (error: any) {
      const status = error.status || HttpStatus.INTERNAL_SERVER_ERROR;
      return new ResponseData(
        null,
        status,
        error.message || HttpMessage.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
