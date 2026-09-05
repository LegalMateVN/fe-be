import { Controller, Get, HttpStatus, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { ThinkingLevel } from './entities/thinking-level.entity';
import { ThinkingLevelService } from './thinking-level.service';

// Endpoint public (mọi user đã đăng nhập, không riêng Admin) — dùng cho bộ
// chọn mức độ suy nghĩ ở composer. CRUD thật nằm ở ThinkingLevelAdminController
// (admin/thinking-levels).
@ApiTags('Thinking Level')
@Controller('thinking-levels')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ThinkingLevelController {
  constructor(private readonly thinkingLevelService: ThinkingLevelService) {}

  @Get()
  @ApiOperation({
    summary: 'List active thinking levels for the chat composer',
  })
  async findAllActive(): Promise<
    ResponseData<(ThinkingLevel & { isMostUsed: boolean })[]>
  > {
    const levels = await this.thinkingLevelService.findAllActive();
    const mostUsedId = await this.thinkingLevelService.getMostUsedThinkingLevelId(
      levels.map((level) => level.id),
    );
    const result = levels.map((level) => ({
      ...level,
      isMostUsed: mostUsedId !== null && level.id === mostUsedId,
    }));
    return new ResponseData<(ThinkingLevel & { isMostUsed: boolean })[]>(
      result,
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }
}
