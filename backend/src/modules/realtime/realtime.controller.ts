import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { throttleLimit } from 'src/guards/throttler.guard';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage, Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { t } from '../../i18n/messages';
import { LawyerPresenceService } from '../lawyer/lawyer-presence.service';
import { User } from '../user/entities/user.entity';
import { AgoraService } from './agora/agora.service';
import {
  HintSignerService,
  HintVerificationKey,
} from './agora/hint-signer.service';
import { signalingIdentity } from './agora/signaling-identity';
import { RealtimeDeviceDto } from './dto/realtime.dto';
import { RealtimeDeviceService } from './realtime-device.service';

export interface RealtimeSession {
  // False (no Agora account configured) means the frontend skips
  // Signaling and reconciles on a timer instead — chat still works.
  realtimeEnabled: boolean;
  // How often to ask /realtime/chat-sync when there is no live hint
  // channel.
  pollIntervalMs: number;
  heartbeatIntervalMs: number;
}

export interface SignalingTokenResponse {
  appId: string;
  // Pass this to Agora's login() unchanged.
  rtmUserId: string;
  token: string;
  expiresAt: string;
  // So a client can judge a hint's expiry without trusting its own clock.
  serverTime: string;
}

const POLL_INTERVAL_MS = 15_000;
const HEARTBEAT_INTERVAL_MS = 60_000;

// A tab asks for a token at startup and once an hour after that, so this
// is generous. Counted by the global AppThrottlerGuard; raised for the
// e2e suite like the other limits (see throttleLimit).
const TOKEN_RATE_LIMIT = {
  default: { limit: throttleLimit('REALTIME_THROTTLE_LIMIT', 20), ttl: 60_000 },
};

// What a browser tab needs to receive realtime hints
// (phase2-data-model.md §4, realtime). Clients and lawyers only: the
// admin portal has no chat.
@ApiTags('Realtime')
@Controller('realtime')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER, Role.LAWYER)
@ApiBearerAuth()
export class RealtimeController {
  constructor(
    private readonly devices: RealtimeDeviceService,
    private readonly agora: AgoraService,
    private readonly signer: HintSignerService,
    private readonly presence: LawyerPresenceService,
  ) {}

  @Post('devices')
  @ApiOperation({
    summary:
      'Register this tab, or keep it alive (heartbeat); also what keeps a lawyer online',
  })
  async register(
    @CurrentUser() user: User,
    @Body() dto: RealtimeDeviceDto,
  ): Promise<ResponseData<RealtimeSession>> {
    await this.devices.touch(user.id, dto.deviceId);
    if (user.role === Role.LAWYER) {
      await this.presence.heartbeat(user.id);
    }
    return new ResponseData(
      {
        realtimeEnabled: this.agora.isEnabled() && this.signer.isConfigured(),
        pollIntervalMs: POLL_INTERVAL_MS,
        heartbeatIntervalMs: HEARTBEAT_INTERVAL_MS,
      },
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  @Delete('devices/:deviceId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Unregister this tab (sent when it closes)' })
  async forget(
    @CurrentUser() user: User,
    @Param('deviceId', ParseUUIDPipe) deviceId: string,
  ): Promise<void> {
    await this.devices.forget(user.id, deviceId);
  }

  // A token is only ever issued for a tab that registered itself, and the
  // check is redone on every renewal, not just the first call.
  @Post('signaling-token')
  @Throttle(TOKEN_RATE_LIMIT)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Get an Agora Signaling token for this tab' })
  async signalingToken(
    @CurrentUser() user: User,
    @Body() dto: RealtimeDeviceDto,
  ): Promise<ResponseData<SignalingTokenResponse>> {
    const identity = signalingIdentity(user.id, dto.deviceId);
    if (!identity) throw new BadRequestException(t('realtime.deviceRequired'));
    if (!(await this.devices.isLive(user.id, dto.deviceId))) {
      throw new BadRequestException(t('realtime.deviceNotRegistered'));
    }
    const token = this.agora.buildRtmToken(identity);
    if (!token) {
      throw new ServiceUnavailableException(t('realtime.unavailable'));
    }
    return new ResponseData(
      {
        appId: this.agora.appId(),
        rtmUserId: token.identity,
        token: token.token,
        expiresAt: token.expiresAt.toISOString(),
        serverTime: new Date().toISOString(),
      },
      HttpStatus.OK,
      HttpMessage.OK,
    );
  }

  // The public half of the hint signing key. Clients cache it by keyId
  // and must never trust a key that came with a hint.
  @Get('hint-verification-key')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Get the public key that signs realtime hints' })
  verificationKey(): ResponseData<HintVerificationKey> {
    const key = this.signer.verificationKey();
    if (!key) throw new ServiceUnavailableException(t('realtime.unavailable'));
    return new ResponseData(key, HttpStatus.OK, HttpMessage.OK);
  }
}
