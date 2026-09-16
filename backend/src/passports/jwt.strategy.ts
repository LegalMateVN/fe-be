import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { t } from '../i18n/messages';
import { UserService } from '../modules/user/user.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    private userService: UserService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET')!,
    });
  }

  // A JWT is only checked for a valid signature + expiry by default — its
  // payload (id/email/role) is whatever was true at LOGIN time, not now.
  // Without this DB lookup, an admin locking a user's account
  // (isActive: false, see UserService.update) has NO effect until that
  // user's token naturally expires (JWT_EXPIRES_IN, 1 day by default) —
  // tested in practice: the old token kept working for every endpoint,
  // including creating new chat sessions, right after being locked. Only
  // a FRESH login was rejected. This adds one query per authenticated
  // request to catch that immediately instead.
  async validate(payload: any) {
    const user = await this.userService.findOne(payload.sub);
    if (!user || !user.isActive) {
      throw new UnauthorizedException(t('auth.accountLocked'));
    }

    return { id: payload.sub, email: payload.email, role: payload.role };
  }
}
