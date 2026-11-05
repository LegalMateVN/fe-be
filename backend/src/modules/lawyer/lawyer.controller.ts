import {
  Controller,
  Get,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';
import { t } from 'src/i18n/messages';
import { QueryReviewsDto } from '../review/dto/review.dto';
import { PublicReview } from '../review/review.service';
import { QueryLawyerDirectoryDto } from './dto/lawyer-directory.dto';
import {
  LawyerAvailabilityResponse,
  LawyerDirectoryItem,
  LawyerDirectoryService,
  LawyerPublicProfile,
} from './lawyer-directory.service';

// A malformed slug is "no such lawyer", not a 400 — and never reaches
// Postgres, which would fail the uuid cast with a 500.
const slugPipe = new ParseUUIDPipe({
  exceptionFactory: () => new NotFoundException(t('lawyer.profileNotFound')),
});

// Public — the home page and the profile page are browsed before anyone is
// logged in. Only fields meant for a public profile are returned (no
// email, phone or license number).
//
// LawyerMeController ('lawyers/me') and LawyerDocumentPublicController
// ('lawyers/documents') are registered before this one in LawyerModule,
// so their paths win over ':slug'.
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

  // Declared before ':slug', which would otherwise take the path.
  @Get('provinces')
  @ApiOperation({
    summary: 'Provinces of approved lawyers with how many practise there',
  })
  async findProvinces(): Promise<
    ResponseData<{ province: string; count: number }>
  > {
    const provinces = await this.lawyerDirectoryService.findProvinces();
    return new ResponseData(provinces, HttpStatus.OK, HttpMessage.OK);
  }

  @Get(':slug')
  @ApiOperation({
    summary:
      'Public profile of an approved lawyer: bio, experience, active services, rating breakdown',
  })
  async findOne(
    @Param('slug', slugPipe) slug: string,
  ): Promise<ResponseData<LawyerPublicProfile>> {
    const profile = await this.lawyerDirectoryService.findProfile(slug);
    return new ResponseData(profile, HttpStatus.OK, HttpMessage.OK);
  }

  @Get(':slug/reviews')
  @ApiOperation({
    summary:
      "A lawyer's visible reviews; filter by stars or with a comment, newest first by default",
  })
  async findReviews(
    @Param('slug', slugPipe) slug: string,
    @Query() query: QueryReviewsDto,
  ): Promise<ResponseData<PublicReview>> {
    const { items, meta } = await this.lawyerDirectoryService.findReviews(
      slug,
      query,
    );
    return new ResponseData(items, HttpStatus.OK, HttpMessage.OK, meta);
  }

  @Get(':slug/availability')
  @ApiOperation({
    summary:
      'Open windows and booked time for the scheduling horizon, plus the booking rules',
  })
  async findAvailability(
    @Param('slug', slugPipe) slug: string,
  ): Promise<ResponseData<LawyerAvailabilityResponse>> {
    const availability =
      await this.lawyerDirectoryService.findAvailability(slug);
    return new ResponseData(availability, HttpStatus.OK, HttpMessage.OK);
  }
}
