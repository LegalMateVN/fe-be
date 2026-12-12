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

    // No user/password is fine: the local Mailpit takes mail without one.
    this.transporter =
      host && port
        ? nodemailer.createTransport({
            host,
            port: Number(port),
            secure: this.configService.get<string>('SMTP_SECURE') === 'true',
            ...(user && pass ? { auth: { user, pass } } : {}),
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

  // The code that approves one withdrawal (WithdrawalCodeService). Sent
  // inside the owner's request, so t() writes it in their language. The
  // mail names the amount and the account so a code nobody asked for is
  // recognisable as an attempt on the wallet.
  async sendWithdrawalCode(to: string, mail: WithdrawalCodeMail) {
    const params = {
      code: mail.code,
      amount: new Intl.NumberFormat('vi-VN').format(mail.amount),
      account: escapeHtml(mail.account),
      minutes: mail.minutes,
    };
    const subject = t('mail.withdrawalCodeSubject', params);
    const html = `
      <p>${t('mail.withdrawalCodeIntro', params)}</p>
      <p style="font-size:28px;font-weight:700;letter-spacing:6px">${mail.code}</p>
      <p>${t('mail.withdrawalCodeExpiry', params)}</p>
      <p>${t('mail.withdrawalCodeWarning')}</p>
    `;

    if (!this.transporter) {
      this.logger.warn(
        `SMTP chưa được cấu hình — mã rút tiền cho ${to}: ${mail.code}`,
      );
      return;
    }
    await this.send(this.transporter, to, subject, html);
  }

  // The code a Google-only account (no password to re-type) confirms its
  // own deletion with (UserService.deleteOwnAccount).
  async sendAccountDeletionCode(to: string, code: string, minutes: number) {
    const subject = t('mail.deletionCodeSubject', { code });
    const html = `
      <p>${t('mail.deletionCodeIntro')}</p>
      <p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p>
      <p>${t('mail.deletionCodeExpiry', { minutes })}</p>
      <p>${t('mail.deletionCodeWarning')}</p>
    `;

    if (!this.transporter) {
      this.logger.warn(
        `SMTP chưa được cấu hình — mã xoá tài khoản cho ${to}: ${code}`,
      );
      return;
    }
    await this.send(this.transporter, to, subject, html);
  }

  isConfigured(): boolean {
    return this.transporter !== null;
  }

  // A newly issued invoice, its PDF attached (InvoiceService's mail job).
  // Sent outside any request, so it's in the default language (vi), like
  // the invoice itself. Throws when the mail server refuses it, so the job
  // tries again.
  async sendInvoice(to: string, mail: InvoiceMail): Promise<void> {
    if (!this.transporter) return;
    const params = {
      name: escapeHtml(mail.buyerName),
      series: mail.series,
      number: mail.number,
      date: mail.issuedOn,
      item: escapeHtml(mail.itemName),
      amount: new Intl.NumberFormat('vi-VN').format(mail.totalAmount),
      code: mail.lookupCode,
    };
    const html = `
      <p>${t('mail.invoiceGreeting', params)}</p>
      <p>${t('mail.invoiceBody')}</p>
      <p>${t('mail.invoiceDetails', params)}</p>
      <p>${t('mail.invoiceLookup', params)} <a href="${mail.lookupUrl}">${t('mail.invoiceCta')}</a>.</p>
    `;
    await this.send(
      this.transporter,
      to,
      t('mail.invoiceSubject', params),
      html,
      [
        {
          filename: mail.pdf.fileName,
          content: mail.pdf.buffer,
          contentType: 'application/pdf',
        },
      ],
    );
  }

  // One of the three new-lawyer fee notices (accountant-voucher.md § B8
  // L1), sent by the every-minute job, so in the default language (vi) and
  // with the time in Vietnam time.
  async sendNewLawyerFeeNotice(
    to: string,
    mail: NewLawyerFeeMail,
  ): Promise<void> {
    const params = {
      name: escapeHtml(mail.recipientName),
      percent: mail.percent,
      standard: mail.standardPercent,
      endsAt: formatVietnamTime(mail.endsAt),
    };
    const key = NEW_LAWYER_FEE_MAIL[mail.kind];
    const html = `
      <p>${t('mail.consultationReminderGreeting', params)}</p>
      <p>${t(key.body, params)}</p>
      <p><a href="${mail.link}">${t('mail.newLawyerFeeCta')}</a></p>
    `;
    if (!this.transporter) {
      this.logger.warn(
        `SMTP chưa được cấu hình — thông báo phí luật sư mới (${mail.kind}) cho ${to}`,
      );
      return;
    }
    await this.send(this.transporter, to, t(key.subject, params), html);
  }

  private async send(
    transporter: nodemailer.Transporter,
    to: string,
    subject: string,
    html: string,
    attachments?: nodemailer.SendMailOptions['attachments'],
  ) {
    await transporter.sendMail({
      attachments,
      from:
        this.configService.get<string>('MAIL_FROM') ||
        '"LegalMateVN" <no-reply@legalmate.local>',
      to,
      subject,
      html,
    });
  }
}

export type NewLawyerFeeNotice = 'started' | 'ending' | 'ended';

export interface NewLawyerFeeMail {
  kind: NewLawyerFeeNotice;
  recipientName: string;
  percent: number;
  standardPercent: number;
  endsAt: Date;
  link: string;
}

const NEW_LAWYER_FEE_MAIL = {
  started: {
    subject: 'mail.newLawyerFeeStartedSubject',
    body: 'mail.newLawyerFeeStartedBody',
  },
  ending: {
    subject: 'mail.newLawyerFeeEndingSubject',
    body: 'mail.newLawyerFeeEndingBody',
  },
  ended: {
    subject: 'mail.newLawyerFeeEndedSubject',
    body: 'mail.newLawyerFeeEndedBody',
  },
} as const;

// "14:00 12/12/2026", Vietnam time whatever the server's time zone.
function formatVietnamTime(at: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hourCycle: 'h23',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  return `${part('hour')}:${part('minute')} ${part('day')}/${part('month')}/${part('year')}`;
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

export interface InvoiceMail {
  buyerName: string;
  series: string;
  // 8 digits, as printed.
  number: string;
  // dd/mm/yyyy.
  issuedOn: string;
  itemName: string;
  // VND.
  totalAmount: number;
  lookupCode: string;
  lookupUrl: string;
  pdf: { buffer: Buffer; fileName: string };
}

export interface WithdrawalCodeMail {
  code: string;
  // VND.
  amount: number;
  // Bank and masked account number, e.g. "Vietcombank ••••5678".
  account: string;
  minutes: number;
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
