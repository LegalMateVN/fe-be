import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFileSync } from 'fs';
import { join } from 'path';
import { t } from '../../i18n/messages';
import type { Locale } from '../../i18n/locale-context';
import { getMessageRetentionDays } from '../consultation-messages/message-retention';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import {
  fillPlaceholders,
  isLegalDocumentSlug,
  LEGAL_DOCUMENT_SLUGS,
  LEGAL_DOCUMENT_TITLES,
  LEGAL_DOCUMENTS_EFFECTIVE_DATE,
  LEGAL_DOCUMENTS_VERSION,
  LegalDocumentSlug,
} from './legal-documents';

export interface LegalDocumentSummary {
  slug: LegalDocumentSlug;
  title: string;
  version: string;
  effectiveDate: string;
}

export interface LegalDocument extends LegalDocumentSummary {
  // Markdown, figures filled in.
  content: string;
}

// Where support questions and data requests go, shown in the documents.
const DEFAULT_CONTACT_EMAIL = 'support@legalmate.vn';

@Injectable()
export class LegalService {
  // The files never change while the process runs.
  private readonly texts = new Map<string, string>();

  constructor(
    private readonly platformSettingsService: PlatformSettingsService,
    private readonly configService: ConfigService,
  ) {}

  list(locale: Locale): LegalDocumentSummary[] {
    return LEGAL_DOCUMENT_SLUGS.map((slug) => this.summary(slug, locale));
  }

  async get(slug: string, locale: Locale): Promise<LegalDocument> {
    if (!isLegalDocumentSlug(slug)) {
      throw new NotFoundException(t('legal.notFound'));
    }
    const values = await this.values(locale);
    return {
      ...this.summary(slug, locale),
      content: fillPlaceholders(this.text(slug, locale), values),
    };
  }

  private summary(
    slug: LegalDocumentSlug,
    locale: Locale,
  ): LegalDocumentSummary {
    return {
      slug,
      title: LEGAL_DOCUMENT_TITLES[slug][locale],
      version: LEGAL_DOCUMENTS_VERSION,
      effectiveDate: LEGAL_DOCUMENTS_EFFECTIVE_DATE,
    };
  }

  // content/<slug>.<locale>.md, copied next to the compiled code by
  // nest-cli.json's assets.
  private text(slug: LegalDocumentSlug, locale: Locale): string {
    const key = `${slug}.${locale}`;
    let text = this.texts.get(key);
    if (text === undefined) {
      text = readFileSync(join(__dirname, 'content', `${key}.md`), 'utf8');
      this.texts.set(key, text);
    }
    return text;
  }

  // The figures the documents quote, read live so an admin's change in
  // PlatformSettings shows here at once.
  private async values(locale: Locale): Promise<Record<string, string>> {
    const rules = await this.platformSettingsService.getPublicRules();
    const vi = locale === 'vi';
    const money = (amount: number) =>
      vi
        ? `${amount.toLocaleString('vi-VN')} đồng`
        : `${amount.toLocaleString('en-US')} VND`;
    const seconds = rules.instantResponseSeconds;
    const instantResponseTime =
      seconds % 60 === 0
        ? vi
          ? `${seconds / 60} phút`
          : `${seconds / 60} minute${seconds === 60 ? '' : 's'}`
        : vi
          ? `${seconds} giây`
          : `${seconds} seconds`;
    const [year, month, day] = LEGAL_DOCUMENTS_EFFECTIVE_DATE.split('-');
    const effectiveDate = vi
      ? `${day}/${month}/${year}`
      : new Date(
          `${LEGAL_DOCUMENTS_EFFECTIVE_DATE}T00:00:00Z`,
        ).toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        });
    return {
      version: LEGAL_DOCUMENTS_VERSION,
      effectiveDate,
      contactEmail:
        this.configService.get<string>('LEGAL_CONTACT_EMAIL')?.trim() ||
        DEFAULT_CONTACT_EMAIL,
      platformFeePercent: String(rules.platformFeePercent),
      minServicePrice: money(rules.minServicePrice),
      maxServicePrice: money(rules.maxServicePrice),
      requestResponseHours: String(rules.requestResponseHours),
      instantResponseTime,
      cancelCutoffMinutes: String(rules.cancelCutoffMinutes),
      joinEarlyMinutes: String(rules.joinEarlyMinutes),
      roomGraceMinutes: String(rules.roomGraceMinutes),
      noShowCancelMinutes: String(rules.noShowCancelMinutes),
      earningHoldHours: String(rules.earningHoldHours),
      minWithdrawalAmount: money(rules.minWithdrawalAmount),
      dailyWithdrawalLimit: money(rules.dailyWithdrawalLimit),
      minTopupAmount: money(rules.minTopupAmount),
      maxTopupAmount: money(rules.maxTopupAmount),
      accountDeletionGraceDays: String(rules.accountDeletionGraceDays),
      messageRetentionDays: String(getMessageRetentionDays(this.configService)),
    };
  }
}
