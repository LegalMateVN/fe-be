import {
  BadRequestException,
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
import { KeycloakLoginError } from '../keycloak/keycloak.errors';
import { KeycloakService, KeycloakTokens } from '../keycloak/keycloak.service';
import { MailService } from '../mail/mail.service';
import { User } from '../user/entities/user.entity';
import { UserService } from '../user/user.service';
import { PasswordResetToken } from './entities/password-reset-token.entity';
import { findPortalMismatch } from './login-portal';

const RESET_TOKEN_TTL_MINUTES = 15;
// Limits to 1 forgot-password request per email every 60s to stop mail
// spam. In-memory is enough at the current scale (1 instance); scaling
// out to multiple instances would need moving this to Redis. The same
// limit applies to asking for the verification email again.
const MAIL_COOLDOWN_MS = 60 * 1000;

// Same shape as before Keycloak: the access token is now Keycloak's (RS256,
// one day like the old JWT_EXPIRES_IN, no refresh token — keycloak-auth.md),
// sent as the same Bearer header.
export interface LoginResult {
  access_token: string;
  user: Pick<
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
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly lastForgotPasswordRequestAt = new Map<string, number>();
  private readonly lastVerificationRequestAt = new Map<string, number>();

  constructor(
    private readonly configService: ConfigService,
    private readonly userService: UserService,
    private readonly keycloakService: KeycloakService,
    private readonly mailService: MailService,
    @InjectRepository(PasswordResetToken)
    private readonly resetTokenRepository: Repository<PasswordResetToken>,
  ) {}

  // Keycloak checks the password; this table still decides whether the
  // account may sign in, and on which page. Deleted, locked and wrong-page
  // are only told once the password matched, so a stranger learns nothing
  // about an email they don't hold the password of.
  async login(
    email: string,
    password: string,
    portal?: Role,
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
    } catch (error) {
      await this.endSession(tokens.refreshToken);
      throw error;
    }

    // findByEmailWithPassword doesn't go through findOne(), so avatarUrl
    // isn't set yet.
    const { avatarUrl } = this.userService.withAvatarUrl(user);
    return {
      access_token: tokens.accessToken,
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

  // Always "succeeds", like forgotPassword: whether an email has an account,
  // or is already verified, isn't for a stranger to find out.
  async resendVerification(email: string): Promise<void> {
    this.checkCooldown(
      this.lastVerificationRequestAt,
      email,
      'auth.verificationEmailCooldown',
    );
    const user = await this.userService.findByEmail(email);
    if (!user || (await this.userService.isEmailVerified(user))) return;
    await this.userService.sendVerificationEmail(user);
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

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
