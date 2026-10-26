import { Body, Controller, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { User } from '../user/entities/user.entity';
import { ConsultationBookingService } from './consultation-booking.service';
import { ClientConsultation } from './consultation.mapper';
import { CreateConsultationDto } from './dto/create-consultation.dto';

// The client's side of hiring a lawyer. Only clients book: lawyers and
// admins have their own portals (phase2-data-model.md §2).
@ApiTags('Consultations')
@Controller('consultations')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER)
@ApiBearerAuth()
export class ConsultationController {
  constructor(private readonly bookingService: ConsultationBookingService) {}

  @Post()
  @ApiOperation({
    summary:
      "Book a scheduled consultation: holds the price from the wallet and waits for the lawyer's answer",
  })
  async create(
    @CurrentUser() user: User,
    @Body() dto: CreateConsultationDto,
  ): Promise<ResponseData<ClientConsultation>> {
    const consultation = await this.bookingService.bookScheduled(user.id, dto);
    return new ResponseData(
      consultation,
      HttpStatus.CREATED,
      'consultation.requested',
    );
  }
}
