import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'crypto';
import { IsNull, Repository } from 'typeorm';
import { MailService } from '../mail/mail.service';
import { User } from '../user/entities/user.entity';
import { UserService } from '../user/user.service';
import { PasswordResetToken } from './entities/password-reset-token.entity';

const RESET_TOKEN_TTL_MINUTES = 15;
// Giới hạn 1 yêu cầu quên-mật-khẩu / email mỗi 60s để chống spam gửi mail.
// In-memory là đủ cho quy mô hiện tại (1 instance); nếu scale ra nhiều
// instance thì cần chuyển sang Redis.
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

  login(user: User) {
    const payload = { email: user.email, sub: user.id, role: user.role };
    // user ở đây tới từ UserService.validateUser() (query riêng có
    // addSelect password để so khớp) — không đi qua findOne() nên chưa có
    // avatarUrl, phải tự gắn ở đây.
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
      // Không tiết lộ email có tồn tại hay không — endpoint luôn "thành công".
      return;
    }

    // Vô hiệu hoá các token cũ chưa dùng của user trước khi tạo token mới.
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
      throw new BadRequestException(
        'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn',
      );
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
        'Bạn vừa yêu cầu đặt lại mật khẩu, vui lòng thử lại sau ít phút',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    this.lastForgotPasswordRequestAt.set(key, now);
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
