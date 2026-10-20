import { Controller, Get, HttpStatus, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { QueryLawyerDirectoryDto } from './dto/lawyer-directory.dto';
import {
  LawyerDirectoryItem,
  LawyerDirectoryService,
} from './lawyer-directory.service';

// Public — the home page lists lawyers before anyone is logged in. Only
// fields meant for a public profile are returned (no email, phone or
// license number).
@ApiTags('Lawyers')
@Controller('lawyers')
export class LawyerController {
  constructor(
    private readonly lawyerDirectoryService: LawyerDirectoryService,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'List approved lawyers of active accounts, best rated first; filter by practice area slug',
  })
  async findAll(
    @Query() query: QueryLawyerDirectoryDto,
  ): Promise<ResponseData<LawyerDirectoryItem>> {
    const { items, meta } = await this.lawyerDirectoryService.findAll(query);
    return new ResponseData(items, HttpStatus.OK, HttpMessage.OK, meta);
  }
}
