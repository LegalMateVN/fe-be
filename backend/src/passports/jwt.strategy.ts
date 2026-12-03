import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { passportJwtSecret } from 'jwks-rsa';
import { Role } from '../global/globalEnum';
import { t } from '../i18n/messages';
import { sessionEndedError } from '../modules/auth/session-ended';
import { KeycloakService } from '../modules/keycloak/keycloak.service';
import { UserService } from '../modules/user/user.service';
import { UserSessionService } from '../modules/user-session/user-session.service';

// The claims of a Keycloak access token this strategy reads.
interface KeycloakAccessToken {
  sub: string;
  azp?: string;
  sid?: string;
}

// What every guarded handler gets as req.user / @CurrentUser().
export interface AuthenticatedUser {
  id: number;
  email: string;
  role: Role;
  // The Keycloak session the token belongs to — one per signed-in device.
  sessionId?: string;
}

// Access tokens come from Keycloak (keycloak-auth.md): RS256, checked against
// the realm's published keys (fetched once and cached), issued by the realm
// to this backend's client.
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly keycloakService: KeycloakService,
    private readonly userService: UserService,
    private readonly userSessions: UserSessionService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      algorithms: ['RS256'],
      issuer: keycloakService.issuer(),
      secretOrKeyProvider: passportJwtSecret({
        jwksUri: keycloakService.jwksUri(),
        cache: true,
        rateLimit: true,
        jwksRequestsPerMinute: 10,
      }),
    });
  }

  // A valid signature only says who the token was issued to and that it
  // hasn't expired — not that the account may still be used. This lookup
  // makes an admin locking an account (isActive: false, see
  // UserService.update) or a deletion (UserService.softDelete) take effect
  // on the very next request instead of when the token expires; it is also
  // where the role comes from, so a role change needs no new token. The
  // session is asked too: one replaced by a sign-in on another device of
  // the same kind, signed out, or ended by a password change is refused at
  // once (keycloak-auth.md, "Một phiên cho mỗi loại thiết bị").
  async validate(payload: KeycloakAccessToken): Promise<AuthenticatedUser> {
    // Another client of the same realm (the admin console, a future app)
    // can get tokens too; only this backend's are accepted.
    if (payload.azp !== this.keycloakService.clientId()) {
      throw new UnauthorizedException(t('common.unauthorized'));
    }
    const user = await this.userService.findByKeycloakIdIncludingDeleted(
      payload.sub,
    );
    if (!user || user.deletedAt) {
      throw new UnauthorizedException(t('auth.accountDeleted'));
    }
    if (!user.isActive) {
      throw new UnauthorizedException(t('auth.accountLocked'));
    }
    const ended =
      payload.sid && (await this.userSessions.endReason(payload.sid));
    if (ended) throw sessionEndedError(ended);

    return {
      id: user.id,
      email: user.email,
      role: user.role,
      sessionId: payload.sid,
    };
  }
}
