import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/utils/open_hours.dart';

// The open-hours editor's helpers, as frontend/lib/lawyer-schedule.ts.
void main() {
  test('horizon days start today at local midnight', () {
    final days = horizonDays(3, now: DateTime(2026, 11, 30, 21, 15));
    expect(days, [
      DateTime(2026, 11, 30),
      DateTime(2026, 12, 1),
      DateTime(2026, 12, 2),
    ]);
  });

  test('time options cover the day on the step grid, 24:00 included', () {
    final options = timeOptions(30);
    expect(options.first, 0);
    expect(options[1], 30);
    expect(options.last, 1440);
    expect(options, hasLength(49));
    expect(formatMinutes(510), '08:30');
    expect(formatMinutes(1440), '24:00');
  });

  test('windows open the same hours on each day, earliest first', () {
    final windows = buildWindows(
      [DateTime(2026, 11, 14), DateTime(2026, 11, 13)],
      8 * 60,
      24 * 60,
    );
    expect(windows, [
      {
        'startAt': DateTime(2026, 11, 13, 8).toUtc().toIso8601String(),
        'endAt': DateTime(2026, 11, 14).toUtc().toIso8601String(),
      },
      {
        'startAt': DateTime(2026, 11, 14, 8).toUtc().toIso8601String(),
        'endAt': DateTime(2026, 11, 15).toUtc().toIso8601String(),
      },
    ]);
  });

  test('items are grouped under the local day they start on', () {
    final byDay = groupByDay([
      DateTime(2026, 11, 13, 8),
      DateTime(2026, 11, 13, 19),
      DateTime(2026, 11, 14, 8),
    ], (start) => start);
    expect(byDay.keys, ['2026-11-13', '2026-11-14']);
    expect(byDay['2026-11-13'], hasLength(2));
  });
}
