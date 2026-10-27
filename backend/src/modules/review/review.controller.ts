import {
  Body,
  Controller,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { consultationSlugPipe } from '../consultation/consultation.controller';
import { User } from '../user/entities/user.entity';
import { CreateReviewDto, UpdateReviewDto } from './dto/review.dto';
import { ConsultationReview } from './review.mapper';
import { ReviewService } from './review.service';

// The client's review of one of their consultations, once it took place.
@ApiTags('Reviews')
@Controller('consultations/:slug/review')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER)
@ApiBearerAuth()
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  @Post()
  @ApiOperation({
    summary:
      'Review a completed consultation (once); updates the lawyer rating and notifies the lawyer',
  })
  async create(
    @CurrentUser() user: User,
    @Param('slug', consultationSlugPipe) slug: string,
    @Body() dto: CreateReviewDto,
  ): Promise<ResponseData<ConsultationReview>> {
    const review = await this.reviewService.create(user.id, slug, dto);
    return new ResponseData(review, HttpStatus.CREATED, 'review.created');
  }

  @Patch()
  @ApiOperation({ summary: 'Edit my review of this consultation' })
  async update(
    @CurrentUser() user: User,
    @Param('slug', consultationSlugPipe) slug: string,
    @Body() dto: UpdateReviewDto,
  ): Promise<ResponseData<ConsultationReview>> {
    const review = await this.reviewService.update(user.id, slug, dto);
    return new ResponseData(review, HttpStatus.OK, HttpMessage.OK);
  }
}
