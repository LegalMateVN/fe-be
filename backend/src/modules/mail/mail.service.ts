import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { t } from '../../i18n/messages';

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
    // t() reads the current locale of the request calling
    // forgotPassword() via AsyncLocalStorage (see
    // src/i18n/locale-context.ts) — the email is composed in the user's
    // exact FE language at the time of the request.
    const subject = t('mail.resetPasswordSubject');
    const html = `
      <p>${t('mail.resetPasswordGreeting')}</p>
      <p>${t('mail.resetPasswordIntro')}</p>
      <p><a href="${resetLink}">${t('mail.resetPasswordCta')}</a> ${t('mail.resetPasswordExpiry')}</p>
      <p>${t('mail.resetPasswordIgnore')}</p>
    `;

    if (!this.transporter) {
      // SMTP isn't configured yet (common when running locally) — log the
      // link to the console instead of throwing, so the flow can still be
      // tested end-to-end.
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
