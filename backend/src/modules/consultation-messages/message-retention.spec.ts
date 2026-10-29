import { ConfigService } from '@nestjs/config';
import {
  getMessageRetentionDays,
  getRetentionCutoff,
} from './message-retention';

const configWith = (value?: string) =>
  ({ get: () => value }) as unknown as ConfigService;

describe('getMessageRetentionDays', () => {
  it('defaults to three years, the limitation period for a contract dispute', () => {
    expect(getMessageRetentionDays(configWith(undefined))).toBe(1095);
  });

  it('uses MESSAGE_RETENTION_DAYS when set', () => {
    expect(getMessageRetentionDays(configWith('400'))).toBe(400);
  });

  // A typo must not silently delete everything or switch the clean-up off.
  it.each(['0', '-30', 'abc', '', '30.5'])(
    'ignores an invalid value %p',
    (value) => {
      expect(getMessageRetentionDays(configWith(value))).toBe(1095);
    },
  );
});

describe('getRetentionCutoff', () => {
  // 1095 days back from 2026-10-28, counting the leap day in 2024.
  it('puts the cutoff a retention period back', () => {
    expect(getRetentionCutoff(new Date('2026-10-28T00:00:00Z'), 1095)).toEqual(
      new Date('2023-10-29T00:00:00Z'),
    );
  });
});
