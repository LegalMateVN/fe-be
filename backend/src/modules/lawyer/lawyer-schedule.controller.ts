import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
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
import { RequiredReasonDto } from '../consultation/dto/consultation-action.dto';
import { User } from '../user/entities/user.entity';
import { CreateAvailabilitiesDto } from './dto/lawyer-availability.dto';
import {
  CreateLawyerServiceDto,
  UpdateLawyerServiceDto,
} from './dto/lawyer-service.dto';
import {
  LawyerAvailabilityService,
  MyAvailabilityResponse,
} from './lawyer-availability.service';
import {
  LawyerAvailabilityResponse,
  LawyerDirectoryService,
  LawyerPreview,
} from './lawyer-directory.service';
import {
  LawyerOfferingService,
  MyServicesResponse,
  MyFeeResponse,
} from './lawyer-offering.service';

// What the logged-in lawyer offers and when, and how users see it. Open in
// every verification status (a draft lawyer can prepare them), but users
// only see them once the profile is approved. Every mutation returns the
// whole updated list.
@ApiTags('Lawyer — My Services & Hours')
@Controller('lawyers/me')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.LAWYER)
@ApiBearerAuth()
export class LawyerScheduleController {
  constructor(
    private readonly offeringService: LawyerOfferingService,
    private readonly availabilityService: LawyerAvailabilityService,
    private readonly directoryService: LawyerDirectoryService,
  ) {}

  @Get('preview')
  @ApiOperation({
    summary:
      'My public page as users see it (GET /lawyers/:slug), in any verification status, plus isListed',
  })
  async findPreview(
    @CurrentUser() user: User,
  ): Promise<ResponseData<LawyerPreview>> {
    const result = await this.directoryService.findOwnPreview(user.id);
    return new ResponseData(result, HttpStatus.OK, HttpMessage.OK);
  }

  @Get('preview/availability')
  @ApiOperation({
    summary:
      "The preview's booking panel data (GET /lawyers/:slug/availability), in any verification status",
  })
  async findPreviewAvailability(
    @CurrentUser() user: User,
  ): Promise<ResponseData<LawyerAvailabilityResponse>> {
    const result = await this.directoryService.findOwnAvailability(user.id);
    return new ResponseData(result, HttpStatus.OK, HttpMessage.OK);
  }

  @Get('fee')
  @ApiOperation({
    summary:
      'The platform fee a client hiring me now is charged, and the new-lawyer fee while it runs',
  })
  async findFee(
    @CurrentUser() user: User,
  ): Promise<ResponseData<MyFeeResponse>> {
    const result = await this.offeringService.findMyFee(user.id);
    return new ResponseData(result, HttpStatus.OK, HttpMessage.OK);
  }

  @Get('services')
  @ApiOperation({
    summary:
      'List my services (switched-off ones too), my practice areas and the price/duration rules',
  })
  async findServices(
    @CurrentUser() user: User,
  ): Promise<ResponseData<MyServicesResponse>> {
    const result = await this.offeringService.findMine(user.id);
    return new ResponseData(result, HttpStatus.OK, HttpMessage.OK);
  }

  @Post('services')
  @ApiOperation({
    summary:
      'Add a service: price within the platform range, duration a multiple of the slot step',
  })
  async createService(
    @CurrentUser() user: User,
    @Body() dto: CreateLawyerServiceDto,
  ): Promise<ResponseData<MyServicesResponse>> {
    const result = await this.offeringService.create(user.id, dto);
    return new ResponseData(result, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  @Patch('services/:id')
  @ApiOperation({ summary: 'Edit a service, or switch it off/on (isActive)' })
  async updateService(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLawyerServiceDto,
  ): Promise<ResponseData<MyServicesResponse>> {
    const result = await this.offeringService.update(user.id, id, dto);
    return new ResponseData(result, HttpStatus.OK, HttpMessage.OK);
  }

  @Delete('services/:id')
  @ApiOperation({
    summary: 'Delete a service nobody has booked yet (409 otherwise)',
  })
  async removeService(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<MyServicesResponse>> {
    const result = await this.offeringService.remove(user.id, id);
    return new ResponseData(result, HttpStatus.OK, HttpMessage.OK);
  }

  @Get('availabilities')
  @ApiOperation({
    summary:
      'List my open windows that have not ended, with the bookings inside',
  })
  async findAvailabilities(
    @CurrentUser() user: User,
  ): Promise<ResponseData<MyAvailabilityResponse>> {
    const result = await this.availabilityService.findMine(user.id);
    return new ResponseData(result, HttpStatus.OK, HttpMessage.OK);
  }

  @Post('availabilities')
  @ApiOperation({
    summary:
      'Open one or more windows (on the slot grid, within the horizon); all or nothing, 409 on overlap',
  })
  async createAvailabilities(
    @CurrentUser() user: User,
    @Body() dto: CreateAvailabilitiesDto,
  ): Promise<ResponseData<MyAvailabilityResponse>> {
    const result = await this.availabilityService.create(user.id, dto);
    return new ResponseData(result, HttpStatus.CREATED, HttpMessage.CREATED);
  }

  @Delete('availabilities/:id')
  @ApiOperation({
    summary:
      'Remove a window with no booking inside it (409 otherwise, see force-delete)',
  })
  async removeAvailability(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseData<MyAvailabilityResponse>> {
    const result = await this.availabilityService.remove(user.id, id);
    return new ResponseData(result, HttpStatus.OK, HttpMessage.OK);
  }

  @Post('availabilities/:id/force-delete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Remove a window and take back the bookings inside it',
    description:
      'In one transaction: open requests are rejected and accepted bookings cancelled (counted in cancelCount), each client refunded in full and sent the reason, then the window is removed. 409, with nothing changed, while one of them has started or is past the cancellation cut-off. See phase2-data-model.md §3.1.',
  })
  async forceRemoveAvailability(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RequiredReasonDto,
  ): Promise<ResponseData<MyAvailabilityResponse>> {
    const result = await this.availabilityService.forceRemove(
      user.id,
      id,
      dto.reason,
    );
    return new ResponseData(result, HttpStatus.OK, HttpMessage.OK);
  }
}
