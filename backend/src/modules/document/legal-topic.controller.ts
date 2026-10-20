import { Controller, Get, HttpStatus, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { QueryLegalTopicDto } from './dtos/query-legal-topic.dto';
import { LegalTopic, LegalTopicService } from './legal-topic.service';

// Public — the home page shows suggested questions before login. Only
// article titles of published laws are exposed, nothing user-specific.
// Not under /documents: DocumentController's guarded GET /documents/:id
// would match first.
@ApiTags('documents')
@Controller('legal-topics')
export class LegalTopicController {
  constructor(private readonly legalTopicService: LegalTopicService) {}

  @Get()
  @ApiOperation({
    summary:
      'Random articles (number + title) from the ingested legal corpus, for suggested questions',
  })
  async sample(
    @Query() query: QueryLegalTopicDto,
  ): Promise<ResponseData<LegalTopic>> {
    const topics = await this.legalTopicService.sample(query.limit);
    return new ResponseData(topics, HttpStatus.OK, HttpMessage.OK);
  }
}
