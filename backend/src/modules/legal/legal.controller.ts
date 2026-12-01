import { Controller, Get, HttpStatus, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { getCurrentLocale } from '../../i18n/locale-context';
import {
  LegalDocument,
  LegalDocumentSummary,
  LegalService,
} from './legal.service';

// Public: the terms are read before there is an account to sign in with
// (the sign-up form links to them). The language follows Accept-Language.
@ApiTags('Legal')
@Controller('legal')
export class LegalController {
  constructor(private readonly legalService: LegalService) {}

  @Get()
  @ApiOperation({ summary: 'The legal documents, their titles and version' })
  list(): ResponseData<LegalDocumentSummary[]> {
    return new ResponseData<LegalDocumentSummary[]>(
      this.legalService.list(getCurrentLocale()),
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Get(':slug')
  @ApiOperation({
    summary:
      'One legal document (terms-of-use, privacy-policy, lawyer-terms) as markdown',
  })
  async get(@Param('slug') slug: string): Promise<ResponseData<LegalDocument>> {
    const document = await this.legalService.get(slug, getCurrentLocale());
    return new ResponseData(document, HttpStatus.OK, HttpMessage.OK);
  }
}
