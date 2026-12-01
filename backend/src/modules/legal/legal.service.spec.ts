import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterUserDto } from '../auth/dto/registerUser.dto';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import {
  fillPlaceholders,
  LEGAL_DOCUMENT_SLUGS,
  LEGAL_DOCUMENTS_VERSION,
} from './legal-documents';
import { LegalService } from './legal.service';

describe('LegalService', () => {
  const rules = {
    platformFeePercent: 12,
    minServicePrice: 100000,
    maxServicePrice: 5000000,
    requestResponseHours: 24,
    instantResponseSeconds: 120,
    cancelCutoffMinutes: 30,
    slotStepMinutes: 30,
    reminderBeforeMinutes: 10,
    scheduleHorizonDays: 14,
    joinEarlyMinutes: 5,
    roomGraceMinutes: 5,
    noShowCancelMinutes: 10,
    earningHoldHours: 72,
    minWithdrawalAmount: 50000,
    dailyWithdrawalLimit: 20000000,
    accountDeletionGraceDays: 14,
    minTopupAmount: 10000,
    maxTopupAmount: 50000000,
  };
  const service = new LegalService(
    {
      getPublicRules: jest.fn().mockResolvedValue(rules),
    } as unknown as PlatformSettingsService,
    {
      get: (key: string) =>
        key === 'LEGAL_CONTACT_EMAIL' ? 'hotro@example.vn' : undefined,
    } as unknown as ConfigService,
  );

  // Every document in both languages: its file exists and no "{{name}}"
  // is left unfilled (a misspelt placeholder would show as is).
  for (const slug of LEGAL_DOCUMENT_SLUGS) {
    for (const locale of ['vi', 'en'] as const) {
      it(`serves ${slug} in ${locale} with every figure filled in`, async () => {
        const document = await service.get(slug, locale);

        expect(document.slug).toBe(slug);
        expect(document.version).toBe(LEGAL_DOCUMENTS_VERSION);
        expect(document.title.length).toBeGreaterThan(0);
        expect(document.content).toMatch(/^# /);
        expect(document.content).not.toMatch(/\{\{|\}\}/);
        expect(document.content).toContain('hotro@example.vn');
      });
    }
  }

  it('quotes the live platform figures, formatted for the language', async () => {
    const vi = await service.get('terms-of-use', 'vi');
    expect(vi.content).toContain('2 phút');
    expect(vi.content).toContain('50.000 đồng');

    const en = await service.get('terms-of-use', 'en');
    expect(en.content).toContain('2 minutes');
    expect(en.content).toContain('50,000 VND');

    const lawyer = await service.get('lawyer-terms', 'vi');
    expect(lawyer.content).toContain('12%');
  });

  it('lists the three documents with their titles', () => {
    expect(service.list('vi').map((document) => document.title)).toEqual([
      'Điều khoản sử dụng',
      'Chính sách bảo mật',
      'Quy định dành cho luật sư',
    ]);
  });

  it('answers 404 for a document that does not exist', async () => {
    await expect(service.get('cookies', 'vi')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('leaves an unknown placeholder as it is', () => {
    expect(fillPlaceholders('{{a}} {{ b }} {{c}}', { a: '1', b: '2' })).toBe(
      '1 2 {{c}}',
    );
  });
});

// Sign-up needs an explicit agreement (Luật 91/2025, Điều 9): not ticking
// the box, or not sending it at all, is refused.
describe('RegisterUserDto.acceptTerms', () => {
  const account = {
    name: 'Nguyễn Văn A',
    email: 'a@example.vn',
    phone: '0912345678',
    password: 'StrongPassword123@',
    dateOfBirth: '2000-01-01',
  };

  async function errorsFor(body: object) {
    const errors = await validate(plainToInstance(RegisterUserDto, body));
    return errors.map((error) => error.property);
  }

  it('accepts an account that agreed', async () => {
    expect(await errorsFor({ ...account, acceptTerms: true })).toEqual([]);
  });

  it.each([
    ['missing', {}],
    ['false', { acceptTerms: false }],
    ['a string', { acceptTerms: 'true' }],
  ])('refuses acceptTerms %s', async (_, extra) => {
    expect(await errorsFor({ ...account, ...extra })).toEqual(['acceptTerms']);
  });
});
