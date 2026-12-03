import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from 'src/decorators/current-user.decorator';
import { Roles } from 'src/decorators/roles.decorator';
import { Role } from 'src/global/globalEnum';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import type { AuthenticatedUser } from 'src/passports/jwt.strategy';
import { RegisterPushTokenDto, RemovePushTokenDto } from './dto/push-token.dto';
import { PushTokenService } from './push.service';

// The app's phones (phase2-data-model.md §4, "Push"). Clients and lawyers
// only: admins have no app. The token travels in the body, never the URL,
// so it stays out of access logs.
@ApiTags('Push')
@Controller('push/tokens')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER, Role.LAWYER)
@ApiBearerAuth()
export class PushController {
  constructor(private readonly tokens: PushTokenService) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Register this phone for push, or refresh it' })
  async register(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RegisterPushTokenDto,
  ): Promise<void> {
    await this.tokens.register(
      user.id,
      dto.token,
      dto.platform,
      dto.language,
      user.sessionId,
    );
  }

  @Post('remove')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Stop push on this phone (sent before signing out)',
  })
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RemovePushTokenDto,
  ): Promise<void> {
    await this.tokens.remove(user.id, dto.token);
  }
}
