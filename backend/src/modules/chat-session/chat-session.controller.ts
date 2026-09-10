import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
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

@ApiTags('Chat Sessions')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@Controller('chats/sessions')
export class ChatSessionController {
  constructor(private readonly chatSessionService: ChatSessionService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new chat session' })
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
    summary: 'Get the chat session list for the current user',
    description:
      'Pinned sessions are always returned in full. Unpinned ("recent") sessions are cursor-paginated — pass the previous response\'s nextCursor to fetch the next page.',
  })
  async getUserSessions(
    @CurrentUser() user: any,
    @Query('cursor') cursor?: string,
  ) {
    try {
      const data = await this.chatSessionService.getUserSessions(
        user.id,
        cursor,
      );
      return new ResponseData(data, HttpStatus.OK, HttpMessage.OK);
    } catch (error) {
      return new ResponseData(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        HttpMessage.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('by-slug/:slug')
  @ApiOperation({
    summary: 'Resolve a chat session by its URL slug',
    description:
      'Used by the FE to resolve /sessions/:slug into the real session (and its numeric id) when opening a direct link/bookmark/reload that is not already in the loaded sidebar list.',
  })
  async getSessionBySlug(
    @CurrentUser() user: any,
    @Param('slug') slug: string,
  ) {
    try {
      const data = await this.chatSessionService.getSessionBySlugForUser(
        slug,
        user.id,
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

  @Patch(':id')
  @ApiOperation({ summary: 'Rename and/or pin/unpin a chat session' })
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
    summary: 'Drag-and-drop reorder a chat session in the sidebar',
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
  @ApiOperation({ summary: 'Delete a chat session and all of its messages' })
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
