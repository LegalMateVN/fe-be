import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: nodemailer.Transporter | null;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>('SMTP_HOST');
    const port = this.configService.get<string>('SMTP_PORT');
    const user = this.configService.get<string>('SMTP_USER');
    const pass = this.configService.get<string>('SMTP_PASS');

    this.transporter =
      host && port && user && pass
        ? nodemailer.createTransport({
            host,
            port: Number(port),
            secure: this.configService.get<string>('SMTP_SECURE') === 'true',
            auth: { user, pass },
          })
        : null;
  }

  async sendPasswordResetEmail(to: string, resetLink: string): Promise<void> {
    const subject = 'Đặt lại mật khẩu - LegalMateVN';
    const html = `
      <p>Xin chào,</p>
      <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản LegalMateVN gắn với email này.</p>
      <p><a href="${resetLink}">Nhấn vào đây để đặt lại mật khẩu</a> (liên kết có hiệu lực trong 15 phút).</p>
      <p>Nếu bạn không yêu cầu điều này, hãy bỏ qua email này — mật khẩu của bạn sẽ không bị thay đổi.</p>
    `;

    if (!this.transporter) {
      // Chưa cấu hình SMTP (thường gặp khi chạy local) — log link ra console
      // thay vì throw lỗi, để luồng vẫn test được end-to-end.
      this.logger.warn(
        `SMTP chưa được cấu hình — link đặt lại mật khẩu cho ${to}: ${resetLink}`,
      );
      return;
    }

    await this.transporter.sendMail({
      from:
        this.configService.get<string>('MAIL_FROM') ||
        '"LegalMateVN" <no-reply@legalmate.local>',
      to,
      subject,
      html,
    });
  }
}
