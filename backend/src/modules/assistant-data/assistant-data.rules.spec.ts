import { BadRequestException } from '@nestjs/common';
import {
  excerpt,
  foldName,
  freeRanges,
  nameMatches,
  resolveRange,
  vietnamDate,
  vietnamDateTime,
} from './assistant-data.rules';

const at = (iso: string) => new Date(iso);

describe('assistant data rules', () => {
  describe('Vietnam time', () => {
    it('puts 18:30 UTC on the next Vietnam day', () => {
      expect(vietnamDate(at('2026-11-16T18:30:00Z'))).toBe('2026-11-17');
      expect(vietnamDateTime(at('2026-11-16T18:30:00Z'))).toBe(
        '2026-11-17 01:30',
      );
    });
  });

  describe('resolveRange', () => {
    // 01:30 on 17/11 in Vietnam, still the 16th in UTC.
    const now = at('2026-11-16T18:30:00Z');

    it('defaults to the last 30 Vietnam days up to today', () => {
      const range = resolveRange(undefined, undefined, now);
      expect(range.from).toBe('2026-10-19');
      expect(range.to).toBe('2026-11-17');
      expect(range.start.toISOString()).toBe('2026-10-18T17:00:00.000Z');
      expect(range.end.toISOString()).toBe('2026-11-17T17:00:00.000Z');
    });

    it('includes both ends of an explicit range', () => {
      const range = resolveRange('2026-11-01', '2026-11-30', now);
      expect(range.start.toISOString()).toBe('2026-10-31T17:00:00.000Z');
      expect(range.end.toISOString()).toBe('2026-11-30T17:00:00.000Z');
    });

    it('fills a missing end from the other one', () => {
      expect(resolveRange('2026-11-20', undefined, now).to).toBe('2026-12-19');
      expect(resolveRange(undefined, '2026-11-30', now, 7).from).toBe(
        '2026-11-24',
      );
    });

    it('refuses impossible dates, reversed and overlong ranges', () => {
      expect(() => resolveRange('2026-02-30', undefined, now)).toThrow(
        BadRequestException,
      );
      expect(() => resolveRange('2026-11-30', '2026-11-01', now)).toThrow(
        BadRequestException,
      );
      expect(() => resolveRange('2024-01-01', '2026-01-01', now)).toThrow(
        BadRequestException,
      );
    });
  });

  describe('freeRanges', () => {
    const range = (start: string, end: string) => ({
      startAt: at(start),
      endAt: at(end),
    });
    const show = (ranges: { startAt: Date; endAt: Date }[]) =>
      ranges.map(
        (r) =>
          `${r.startAt.toISOString().slice(11, 16)}-${r.endAt
            .toISOString()
            .slice(11, 16)}`,
      );

    it('cuts the booked time out of the open windows', () => {
      const free = freeRanges(
        [range('2026-11-18T01:00:00Z', '2026-11-18T05:00:00Z')],
        [
          range('2026-11-18T02:00:00Z', '2026-11-18T03:00:00Z'),
          range('2026-11-18T00:00:00Z', '2026-11-18T01:30:00Z'),
        ],
        at('2026-11-17T00:00:00Z'),
        at('2026-11-20T00:00:00Z'),
      );
      expect(show(free)).toEqual(['01:30-02:00', '03:00-05:00']);
    });

    it('clips to [from, to) and merges touching windows', () => {
      const free = freeRanges(
        [
          range('2026-11-18T03:00:00Z', '2026-11-18T06:00:00Z'),
          range('2026-11-18T01:00:00Z', '2026-11-18T03:00:00Z'),
        ],
        [],
        at('2026-11-18T02:00:00Z'),
        at('2026-11-18T05:00:00Z'),
      );
      expect(show(free)).toEqual(['02:00-05:00']);
    });

    it('is empty when everything is booked', () => {
      expect(
        freeRanges(
          [range('2026-11-18T01:00:00Z', '2026-11-18T02:00:00Z')],
          [range('2026-11-18T00:00:00Z', '2026-11-18T03:00:00Z')],
          at('2026-11-17T00:00:00Z'),
          at('2026-11-20T00:00:00Z'),
        ),
      ).toEqual([]);
    });
  });

  describe('names', () => {
    it('folds accents, đ and spacing', () => {
      expect(foldName('  Nguyễn  Văn Đạt ')).toBe('nguyen van dat');
    });

    it('matches whole words typed with or without accents', () => {
      expect(nameMatches('Nguyễn Văn An', 'an')).toBe(true);
      expect(nameMatches('Nguyễn Văn An', 'nguyen an')).toBe(true);
      expect(nameMatches('Trần Văn Toàn', 'an')).toBe(false);
      expect(nameMatches('Nguyễn Văn An', '   ')).toBe(false);
    });
  });

  it('cuts long text with an ellipsis', () => {
    expect(excerpt('  abc  ', 5)).toBe('abc');
    expect(excerpt('abcdefgh', 5)).toBe('abcde…');
    expect(excerpt(null, 5)).toBeNull();
  });
});
