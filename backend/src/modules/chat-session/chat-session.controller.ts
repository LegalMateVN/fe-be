import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ChatSessionService } from './chat-session.service';
import { CreateSessionDto } from './dto/create-session.dto';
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
}
