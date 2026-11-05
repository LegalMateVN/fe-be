import { Controller, Get, HttpStatus, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import {
  QuestionStatsQueryDto,
  UnansweredQuestionsQueryDto,
} from './dto/question-stats-query.dto';
import {
  QuestionStatsDto,
  UnansweredQuestionDto,
} from './dto/question-stats.dto';
import { QuestionStatsService } from './question-stats.service';

@ApiTags('Question statistics')
@Controller('question-stats')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class QuestionStatsController {
  constructor(private readonly questionStats: QuestionStatsService) {}

  @Get()
  @ApiOperation({
    summary: 'Get what people ask the AI assistant',
    description:
      'Admin-only endpoint. Returns how many questions and conversations the ' +
      'range holds, the answers broken down by status, the practice areas the ' +
      'questions were tagged with (and how many of each the assistant could ' +
      'not answer), the phrases that come up in the most conversations, and ' +
      'the questions asked more than once.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Question statistics loaded successfully.',
  })
  async getStats(
    @Query() query: QuestionStatsQueryDto,
  ): Promise<ResponseData<QuestionStatsDto>> {
    return new ResponseData<QuestionStatsDto>(
      await this.questionStats.getStats(query.days),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Get('unanswered')
  @ApiOperation({
    summary: 'Get the questions the AI assistant could not answer',
    description:
      'Admin-only endpoint. The newest questions whose answer was no_context, ' +
      'out_of_scope, error or service_unavailable, each with the practice area ' +
      'it was tagged with — the list to grow the document library from.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Unanswered questions loaded successfully.',
  })
  async getUnanswered(
    @Query() query: UnansweredQuestionsQueryDto,
  ): Promise<ResponseData<UnansweredQuestionDto[]>> {
    return new ResponseData<UnansweredQuestionDto[]>(
      await this.questionStats.getUnanswered(query.days, query.limit),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }
}
