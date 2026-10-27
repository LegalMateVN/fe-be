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

    await this.send(this.transporter, to, subject, html);
  }

  // Sent by the consultation cron, outside any request, so it's in the
  // default language (vi). The time is shown in Vietnam time whatever the
  // server's time zone.
  async sendConsultationReminder(
    to: string,
    reminder: ConsultationReminderMail,
  ): Promise<void> {
    const startAt = new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'full',
      timeStyle: 'short',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(reminder.startAt);
    const params = {
      name: escapeHtml(reminder.recipientName),
      counterpart: escapeHtml(reminder.counterpartName),
      service: escapeHtml(reminder.serviceName),
      startAt,
      minutes: reminder.minutes,
    };
    const subject = t('mail.consultationReminderSubject', params);
    const html = `
      <p>${t('mail.consultationReminderGreeting', params)}</p>
      <p>${t('mail.consultationReminderBody', params)}</p>
      <p><a href="${reminder.link}">${t('mail.consultationReminderCta')}</a></p>
    `;

    if (!this.transporter) {
      this.logger.warn(
        `SMTP chưa được cấu hình — nhắc lịch cho ${to}: ${reminder.serviceName} lúc ${startAt}`,
      );
      return;
    }
    await this.send(this.transporter, to, subject, html);
  }

  private async send(
    transporter: nodemailer.Transporter,
    to: string,
    subject: string,
    html: string,
  ) {
    await transporter.sendMail({
      from:
        this.configService.get<string>('MAIL_FROM') ||
        '"LegalMateVN" <no-reply@legalmate.local>',
      to,
      subject,
      html,
    });
  }
}

export interface ConsultationReminderMail {
  recipientName: string;
  // The other side: the lawyer for the client and vice versa.
  counterpartName: string;
  serviceName: string;
  startAt: Date;
  minutes: number;
  link: string;
}

// Names and service titles are typed by users and go into HTML.
function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
