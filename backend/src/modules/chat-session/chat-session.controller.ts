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
import { User } from '../user/entities/user.entity';

@ApiTags('Chat Sessions')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@Controller('chats/sessions')
export class ChatSessionController {
  constructor(private readonly chatSessionService: ChatSessionService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new chat session' })
  async createSession(
    @CurrentUser() user: User,
    @Body() dto: CreateSessionDto,
  ) {
    const data = await this.chatSessionService.createSession(
      user.id,
      dto.title,
    );
    return new ResponseData(data, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  @Get()
  @ApiOperation({
    summary: 'Get the chat session list for the current user',
    description:
      'Pinned sessions are always returned in full. Unpinned ("recent") sessions are cursor-paginated — pass the previous response\'s nextCursor to fetch the next page.',
  })
  async getUserSessions(
    @CurrentUser() user: User,
    @Query('cursor') cursor?: string,
  ) {
    const data = await this.chatSessionService.getUserSessions(user.id, cursor);
    return new ResponseData(data, HttpStatus.OK, HttpMessage.OK);
  }

  @Get('by-slug/:slug')
  @ApiOperation({
    summary: 'Resolve a chat session by its URL slug',
    description:
      'Used by the FE to resolve /sessions/:slug into the real session (and its numeric id) when opening a direct link/bookmark/reload that is not already in the loaded sidebar list.',
  })
  async getSessionBySlug(
    @CurrentUser() user: User,
    @Param('slug') slug: string,
  ) {
    const data = await this.chatSessionService.getSessionBySlugForUser(
      slug,
      user.id,
    );
    return new ResponseData(data, HttpStatus.OK, HttpMessage.OK);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Rename and/or pin/unpin a chat session' })
  async updateSession(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: UpdateSessionDto,
  ) {
    const data = await this.chatSessionService.updateSession(+id, user.id, {
      title: dto.title,
      isPinned: dto.isPinned,
    });
    return new ResponseData(data, HttpStatus.OK, HttpMessage.OK);
  }

  @Patch(':id/reorder')
  @ApiOperation({
    summary: 'Drag-and-drop reorder a chat session in the sidebar',
  })
  async reorderSession(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: ReorderSessionDto,
  ) {
    const data = await this.chatSessionService.reorderSession(
      +id,
      user.id,
      dto.prevSessionId ?? null,
      dto.nextSessionId ?? null,
    );
    return new ResponseData(data, HttpStatus.OK, HttpMessage.OK);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a chat session and all of its messages' })
  async deleteSession(@CurrentUser() user: User, @Param('id') id: string) {
    await this.chatSessionService.deleteSession(+id, user.id);
    return new ResponseData(null, HttpStatus.OK, HttpMessage.OK);
  }
}
