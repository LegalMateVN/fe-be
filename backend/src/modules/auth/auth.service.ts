import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'crypto';
import { ResponseData } from 'src/global/globalClass';
import { Role } from 'src/global/globalEnum';
import { IsNull, Repository } from 'typeorm';
import { MessageKey, t } from '../../i18n/messages';
import {
  KeycloakCodeError,
  KeycloakLoginError,
  KeycloakSessionError,
} from '../keycloak/keycloak.errors';
import {
  GOOGLE_IDP_ALIAS,
  KeycloakService,
  KeycloakTokenClaims,
  KeycloakTokens,
  readTokenClaims,
} from '../keycloak/keycloak.service';
import { MailService } from '../mail/mail.service';
import { User } from '../user/entities/user.entity';
import { UserService } from '../user/user.service';
import {
  SessionEndReason,
  SessionKind,
} from '../user-session/entities/user-session.entity';
import { UserSessionService } from '../user-session/user-session.service';
import { PasswordResetToken } from './entities/password-reset-token.entity';
import { findPortalMismatch } from './login-portal';
import { sessionEndedError } from './session-ended';

const RESET_TOKEN_TTL_MINUTES = 15;
// Limits to 1 forgot-password request per email every 60s to stop mail
// spam. In-memory is enough at the current scale (1 instance); scaling
// out to multiple instances would need moving this to Redis. The same
// limit applies to asking for the verification email again.
const MAIL_COOLDOWN_MS = 60 * 1000;
// Whether Google is switched on is asked of Keycloak at most this often.
const GOOGLE_STATUS_TTL_MS = 60 * 1000;

export type SessionUser = Pick<
  User,
  | 'id'
  | 'name'
  | 'email'
  | 'phone'
  | 'dateOfBirth'
  | 'isActive'
  | 'avatarUrl'
  | 'created_At'
  | 'updated_At'
  | 'role'
>;

// What sign-in and refresh hand out (keycloak-auth.md, "Phiên đăng nhập"):
// Keycloak's access token (RS256, 15 minutes) sent as a Bearer header, and
// the refresh token of the Keycloak session behind it. Lifetimes are in
// seconds, as Keycloak reports them. The controller moves refresh_token into
// an HttpOnly cookie for the web app.
export interface LoginResult {
  access_token: string;
  expires_in: number;
  refresh_token: string;
  refresh_expires_in: number;
  user: SessionUser;
}

// What a page or the app needs to start a sign-in with Google: Keycloak's
// authorization endpoint and client, to which it adds its own redirect_uri,
// state and PKCE challenge (keycloak-auth.md, "Đăng nhập bằng Google").
export interface GoogleSignInConfig {
  enabled: boolean;
  authorizationEndpoint: string;
  clientId: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly lastForgotPasswordRequestAt = new Map<string, number>();
  private readonly lastVerificationRequestAt = new Map<string, number>();
  private googleStatus: { enabled: boolean; checkedAt: number } | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly userService: UserService,
    private readonly keycloakService: KeycloakService,
    private readonly mailService: MailService,
    private readonly userSessions: UserSessionService,
    @InjectRepository(PasswordResetToken)
    private readonly resetTokenRepository: Repository<PasswordResetToken>,
  ) {}

  // Keycloak checks the password; this table still decides whether the
  // account may sign in, and on which page. Deleted, locked and wrong-page
  // are only told once the password matched, so a stranger learns nothing
  // about an email they don't hold the password of. `kind` is the device
  // signing in (sessionKindOf): its earlier session of that kind ends.
  async login(
    email: string,
    password: string,
    portal?: Role,
    kind: SessionKind | null = null,
  ): Promise<LoginResult> {
    const user = await this.userService.findByEmailWithPassword(email);
    if (!user) {
      throw new UnauthorizedException(t('auth.invalidCredentials'));
    }
    if (
      !user.keycloakId &&
      !(await this.userService.carryOverToKeycloak(user, password))
    ) {
      throw new UnauthorizedException(t('auth.invalidCredentials'));
    }

    let tokens: KeycloakTokens;
    try {
      tokens = await this.keycloakService.passwordGrant(email, password);
    } catch (error) {
      if (!(error instanceof KeycloakLoginError)) throw error;
      if (error.reason === 'invalidCredentials') {
        throw new UnauthorizedException(t('auth.invalidCredentials'));
      }
      if (error.reason === 'disabled') {
        // Only an admin in the Keycloak console disables a user; the app
        // itself locks accounts in this table.
        throw new UnauthorizedException(t('auth.accountLocked'));
      }
      // Keycloak asks for the email only after the password matched.
      this.assertMaySignIn(user);
      throw new ForbiddenException(
        new ResponseData(
          { reason: 'emailNotVerified' },
          HttpStatus.FORBIDDEN,
          'auth.emailNotVerified',
        ),
      );
    }

    try {
      this.assertMaySignIn(user);
      const mismatch = findPortalMismatch(user.role, portal);
      if (mismatch) {
        // No session for the wrong sign-in page; accountRole lets the page
        // link to the right one.
        throw new ForbiddenException(
          new ResponseData(
            { accountRole: user.role },
            HttpStatus.FORBIDDEN,
            mismatch,
          ),
        );
      }
      await this.openSession(user, tokens, kind);
    } catch (error) {
      await this.endSession(tokens.refreshToken);
      throw error;
    }

    return this.toLoginResult(tokens, user);
  }

  // A new access token for a signed-in device. The users table is asked
  // again, like the JwtStrategy does on every request: a locked or deleted
  // account can't keep its session alive by refreshing, and its Keycloak
  // session is ended on the way out. So is a session another sign-in of the
  // same kind replaced, should ending it on Keycloak have failed.
  async refresh(refreshToken: string): Promise<LoginResult> {
    const sessionId = sessionIdOf(refreshToken);
    const ended = sessionId && (await this.userSessions.endReason(sessionId));
    if (ended) {
      await this.endSession(refreshToken);
      throw sessionEndedError(ended);
    }

    let tokens: KeycloakTokens;
    try {
      tokens = await this.keycloakService.refreshGrant(refreshToken);
    } catch (error) {
      if (error instanceof KeycloakSessionError) {
        // Ended on Keycloak between the check above and now.
        const reason =
          sessionId && (await this.userSessions.endReason(sessionId));
        throw reason
          ? sessionEndedError(reason)
          : new UnauthorizedException(t('auth.sessionExpired'));
      }
      throw error;
    }

    const user = await this.userService.findByKeycloakIdIncludingDeleted(
      readTokenClaims(tokens.accessToken).sub,
    );
    try {
      if (!user) throw new UnauthorizedException(t('auth.accountDeleted'));
      this.assertMaySignIn(user);
    } catch (error) {
      await this.endSession(tokens.refreshToken);
      throw error;
    }
    return this.toLoginResult(tokens, user);
  }

  async googleSignInConfig(): Promise<GoogleSignInConfig> {
    return {
      enabled: await this.isGoogleEnabled(),
      authorizationEndpoint: this.keycloakService.authorizationEndpoint(),
      clientId: this.keycloakService.clientId(),
    };
  }

  // The end of a sign-in with Google, for client accounts only. By now
  // Keycloak has done its part: a new Google account became a Keycloak user,
  // and one whose email already had an account was linked to it only after
  // its password was typed on Keycloak's page. What's left is this table:
  // the same checks as a password sign-in, or — no row yet — the new
  // account, made from what Google gave.
  async googleSignIn(
    code: string,
    redirectUri: string,
    codeVerifier: string,
    kind: SessionKind | null = null,
  ): Promise<LoginResult> {
    let tokens: KeycloakTokens;
    try {
      tokens = await this.keycloakService.codeGrant(
        code,
        redirectUri,
        codeVerifier,
      );
    } catch (error) {
      if (error instanceof KeycloakCodeError) {
        throw new BadRequestException(t('auth.googleSignInFailed'));
      }
      throw error;
    }

    const claims = readTokenClaims(tokens.accessToken);
    try {
      const user =
        (await this.userService.findByKeycloakIdIncludingDeleted(claims.sub)) ??
        (await this.createGoogleAccount(claims));

      this.assertMaySignIn(user);
      const mismatch = findPortalMismatch(user.role, Role.USER);
      if (mismatch) {
        // A lawyer or admin who just linked Google on Keycloak's page: their
        // sign-in pages have no Google button, so the link goes again.
        await this.keycloakService
          .unlinkIdentityProvider(claims.sub, GOOGLE_IDP_ALIAS)
          .catch((unlinkError) =>
            this.logger.warn(`Failed to unlink Google: ${unlinkError}`),
          );
        throw new ForbiddenException(
          new ResponseData(
            { accountRole: user.role },
            HttpStatus.FORBIDDEN,
            mismatch,
          ),
        );
      }
      await this.openSession(user, tokens, kind);
      return this.toLoginResult(tokens, user);
    } catch (error) {
      await this.endSession(tokens.refreshToken);
      throw error;
    }
  }

  // No row for this Keycloak user: a first sign-in with Google, which makes
  // a client account (the page says that continuing means agreeing to the
  // terms). The email may still have a row of its own: an account from
  // before Keycloak (no Keycloak user, so Keycloak had nothing to link to)
  // or one waiting to be purged. Neither is taken over by a Google sign-in.
  private async createGoogleAccount(claims: KeycloakTokenClaims) {
    if (!claims.email) {
      throw new BadRequestException(t('auth.googleSignInFailed'));
    }
    const existing = await this.userService.findByEmailWithPassword(
      claims.email,
    );
    if (existing) {
      throw new ConflictException(
        t(
          existing.deletedAt
            ? 'user.emailPendingDeletion'
            : 'auth.googleEmailNeedsPassword',
        ),
      );
    }
    return this.userService.createFromGoogle(
      claims.sub,
      claims.email,
      claims.name,
    );
  }

  // Keycloak down counts as "off": the button just isn't shown.
  private async isGoogleEnabled(): Promise<boolean> {
    const now = Date.now();
    if (
      this.googleStatus &&
      now - this.googleStatus.checkedAt < GOOGLE_STATUS_TTL_MS
    ) {
      return this.googleStatus.enabled;
    }
    const enabled = await this.keycloakService
      .isIdentityProviderEnabled(GOOGLE_IDP_ALIAS)
      .catch(() => false);
    this.googleStatus = { enabled, checkedAt: now };
    return enabled;
  }

  // Signs one device out: its Keycloak session ends, and with it the
  // refresh token. Other devices keep their own sessions. The access token
  // already out stops working too when the session has a row (the web app
  // and the mobile app); one opened by a script runs until it expires (up
  // to 15 minutes).
  async logout(refreshToken: string): Promise<void> {
    const sessionId = sessionIdOf(refreshToken);
    if (sessionId) {
      await this.userSessions
        .end(sessionId, SessionEndReason.LOGOUT)
        .catch((error) =>
          this.logger.warn(`Failed to record a sign-out: ${error}`),
        );
    }
    await this.endSession(refreshToken);
  }

  // Always "succeeds", like forgotPassword: whether an email has an account,
  // or is already verified, isn't for a stranger to find out. `fromApp`:
  // asked for in the mobile app (UserService.sendVerificationEmail).
  async resendVerification(email: string, fromApp = false): Promise<void> {
    this.checkCooldown(
      this.lastVerificationRequestAt,
      email,
      'auth.verificationEmailCooldown',
    );
    const user = await this.userService.findByEmail(email);
    if (!user || (await this.userService.isEmailVerified(user))) return;
    await this.userService.sendVerificationEmail(user, fromApp);
  }

  async forgotPassword(email: string): Promise<void> {
    this.checkCooldown(
      this.lastForgotPasswordRequestAt,
      email,
      'auth.forgotPasswordCooldown',
    );

    const user = await this.userService.findByEmail(email);
    if (!user) {
      // Doesn't reveal whether the email exists — the endpoint always
      // "succeeds".
      return;
    }

    // Invalidates the user's old unused tokens before creating a new one.
    await this.resetTokenRepository.update(
      { userId: user.id, usedAt: IsNull() },
      { usedAt: new Date() },
    );

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(
      Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000,
    );

    await this.resetTokenRepository.save(
      this.resetTokenRepository.create({
        userId: user.id,
        tokenHash,
        expiresAt,
        usedAt: null,
      }),
    );

    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3001';
    const resetLink = `${frontendUrl}/reset-password?token=${rawToken}`;

    await this.mailService.sendPasswordResetEmail(user.email, resetLink);
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const tokenHash = this.hashToken(token);
    const resetToken = await this.resetTokenRepository.findOneBy({
      tokenHash,
    });

    if (
      !resetToken ||
      resetToken.usedAt ||
      resetToken.expiresAt.getTime() < Date.now()
    ) {
      throw new BadRequestException(t('auth.resetLinkInvalid'));
    }

    await this.userService.setPassword(resetToken.userId, newPassword);

    resetToken.usedAt = new Date();
    await this.resetTokenRepository.save(resetToken);

    // Whoever knew the old password is signed out everywhere.
    await this.userService.endSessions(resetToken.userId);
  }

  private checkCooldown(
    lastRequestAt: Map<string, number>,
    email: string,
    message: MessageKey,
  ): void {
    const key = email.trim().toLowerCase();
    const previous = lastRequestAt.get(key);
    const now = Date.now();

    if (previous && now - previous < MAIL_COOLDOWN_MS) {
      throw new HttpException(t(message), HttpStatus.TOO_MANY_REQUESTS);
    }

    lastRequestAt.set(key, now);
  }

  private assertMaySignIn(user: User): void {
    if (user.deletedAt) {
      throw new UnauthorizedException(t('auth.accountDeleted'));
    }
    if (!user.isActive) {
      throw new UnauthorizedException(t('auth.accountLocked'));
    }
  }

  // Best effort: a session Keycloak couldn't end still expires on its own,
  // and this table refuses its token on every request meanwhile.
  private async endSession(refreshToken: string): Promise<void> {
    await this.keycloakService.logout(refreshToken).catch((error) => {
      this.logger.warn(`Failed to end a Keycloak session: ${error}`);
    });
  }

  // Records the new session of the web app or the mobile app, which ends the
  // account's earlier one of that kind (UserSessionService).
  private async openSession(
    user: User,
    tokens: KeycloakTokens,
    kind: SessionKind | null,
  ): Promise<void> {
    if (!kind) return;
    const { sid } = readTokenClaims(tokens.accessToken);
    if (sid) await this.userSessions.start(user.id, sid, kind);
  }

  private toLoginResult(tokens: KeycloakTokens, user: User): LoginResult {
    // Neither lookup goes through findOne(), so avatarUrl isn't set yet.
    const { avatarUrl } = this.userService.withAvatarUrl(user);
    return {
      access_token: tokens.accessToken,
      expires_in: tokens.expiresIn,
      refresh_token: tokens.refreshToken,
      refresh_expires_in: tokens.refreshExpiresIn,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        dateOfBirth: user.dateOfBirth,
        isActive: user.isActive,
        avatarUrl,
        created_At: user.created_At,
        updated_At: user.updated_At,
        role: user.role,
      },
    };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}

// The Keycloak session a refresh token belongs to. Read without checking
// the signature: it only picks the row to look at, and Keycloak checks the
// token itself.
function sessionIdOf(refreshToken: string): string | undefined {
  try {
    return readTokenClaims(refreshToken).sid;
  } catch {
    return undefined;
  }
}
