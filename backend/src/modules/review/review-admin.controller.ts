import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { User } from '../user/entities/user.entity';
import { QueryAdminReviewsDto, SetReviewHiddenDto } from './dto/review.dto';
import { AdminReview } from './review.mapper';
import { ReviewService } from './review.service';

// Moderation: every review with its real reviewer, and hiding the abusive
// ones from the profiles and the rating totals.
@ApiTags('Review Admin')
@Controller('admin/reviews')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class ReviewAdminController {
  constructor(private readonly reviewService: ReviewService) {}

  @Get()
  @ApiOperation({
    summary: 'All reviews, newest first; filter by visibility, rating, name',
  })
  async findAll(
    @Query() query: QueryAdminReviewsDto,
  ): Promise<ResponseData<AdminReview>> {
    const { items, meta } = await this.reviewService.findAllForAdmin(query);
    return new ResponseData(items, HttpStatus.OK, HttpMessage.OK, meta);
  }

  @Patch(':id')
  @ApiOperation({
    summary: "Hide or show a review; the lawyer's rating is recomputed",
  })
  async setHidden(
    @CurrentUser() admin: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SetReviewHiddenDto,
  ): Promise<ResponseData<AdminReview>> {
    const review = await this.reviewService.setHidden(
      id,
      dto.isHidden,
      admin.id,
    );
    return new ResponseData(
      review,
      HttpStatus.OK,
      dto.isHidden ? 'review.hidden' : 'review.shown',
    );
  }
}
