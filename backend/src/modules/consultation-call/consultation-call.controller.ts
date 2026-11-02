import {
  Controller,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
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
import { t } from '../../i18n/messages';
import { User } from '../user/entities/user.entity';
import {
  CallCredential,
  CallViewer,
  ConsultationCallService,
} from './consultation-call.service';

const consultationSlugPipe = new ParseUUIDPipe({
  exceptionFactory: () => new NotFoundException(t('consultation.notFound')),
});

// The voice call of one consultation (phase2-data-model.md §4, "Gọi điện
// trong phiên"). Both roles use the same two routes: the consultation
// says which side the caller is on, so the lawyer portal and the public
// site share one service — the same arrangement as the chat routes.
@ApiTags('Consultation call')
@Controller('consultations')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER, Role.LAWYER)
@ApiBearerAuth()
export class ConsultationCallController {
  constructor(private readonly calls: ConsultationCallService) {}

  @Post(':slug/call')
  @ApiOperation({
    summary:
      'Start the call, pick it up, or rejoin it — and get an Agora RTC token',
  })
  async join(
    @CurrentUser() user: User,
    @Param('slug', consultationSlugPipe) slug: string,
  ): Promise<ResponseData<CallCredential>> {
    const credential = await this.calls.join(viewer(user), slug);
    return new ResponseData(credential, HttpStatus.OK, HttpMessage.OK);
  }

  @Post(':slug/call/end')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Hang up, refuse, or give up on the call (the server tells which)',
  })
  async end(
    @CurrentUser() user: User,
    @Param('slug', consultationSlugPipe) slug: string,
  ): Promise<void> {
    await this.calls.end(viewer(user), slug);
  }
}

function viewer(user: User): CallViewer {
  return { userId: user.id, isLawyer: user.role === Role.LAWYER };
}
