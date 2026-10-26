import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'crypto';
import { ResponseData } from 'src/global/globalClass';
import { Role } from 'src/global/globalEnum';
import { IsNull, Repository } from 'typeorm';
import { t } from '../../i18n/messages';
import { MailService } from '../mail/mail.service';
import { User } from '../user/entities/user.entity';
import { UserService } from '../user/user.service';
import { PasswordResetToken } from './entities/password-reset-token.entity';
import { findPortalMismatch } from './login-portal';

const RESET_TOKEN_TTL_MINUTES = 15;
// Limits to 1 forgot-password request per email every 60s to stop mail
// spam. In-memory is enough at the current scale (1 instance); scaling
// out to multiple instances would need moving this to Redis.
const FORGOT_PASSWORD_COOLDOWN_MS = 60 * 1000;

@Injectable()
export class AuthService {
  private readonly lastForgotPasswordRequestAt = new Map<string, number>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly userService: UserService,
    private readonly mailService: MailService,
    @InjectRepository(PasswordResetToken)
    private readonly resetTokenRepository: Repository<PasswordResetToken>,
  ) {}

  login(user: User, portal?: Role) {
    // No token for the wrong sign-in page; accountRole lets the page link
    // to the right one.
    const mismatch = findPortalMismatch(user.role, portal);
    if (mismatch) {
      throw new ForbiddenException(
        new ResponseData(
          { accountRole: user.role },
          HttpStatus.FORBIDDEN,
          mismatch,
        ),
      );
    }
    const payload = { email: user.email, sub: user.id, role: user.role };
    // The user here comes from UserService.validateUser() (a separate
    // query with addSelect password for comparison) — it doesn't go
    // through findOne(), so avatarUrl isn't set yet, it must be attached
    // here.
    const { avatarUrl } = this.userService.withAvatarUrl(user);

    return {
      access_token: this.jwtService.sign(payload),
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

  async forgotPassword(email: string): Promise<void> {
    this.checkForgotPasswordCooldown(email);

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

  private checkForgotPasswordCooldown(email: string): void {
    const key = email.trim().toLowerCase();
    const lastRequestAt = this.lastForgotPasswordRequestAt.get(key);
    const now = Date.now();

    if (lastRequestAt && now - lastRequestAt < FORGOT_PASSWORD_COOLDOWN_MS) {
      throw new HttpException(
        t('auth.forgotPasswordCooldown'),
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    this.lastForgotPasswordRequestAt.set(key, now);
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
