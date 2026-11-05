import { Controller, Get, HttpStatus, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { ThinkingLevel } from './entities/thinking-level.entity';
import { ThinkingLevelService } from './thinking-level.service';

// A public endpoint (any logged-in user, not just Admin) — used by the
// thinking-level picker in the composer. Real CRUD lives in
// ThinkingLevelAdminController (admin/thinking-levels).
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
    const mostUsedId =
      await this.thinkingLevelService.getMostUsedThinkingLevelId(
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
