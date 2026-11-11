import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/booking.dart';
import 'package:legalmate/utils/booking_slots.dart';

import '../support/fakes_booking.dart';

void main() {
  final now = DateTime(2026, 11, 12, 8, 10);

  LawyerAvailability availability({
    List<(DateTime, DateTime)> windows = const [],
    List<(DateTime, DateTime)> busy = const [],
    int horizon = 7,
  }) => LawyerAvailability.fromJson(
    availabilityJson(
      windows: windows,
      busy: busy,
      rules: rulesJson(scheduleHorizonDays: horizon),
    ),
  );

  List<String> times(BookingDay day) => [
    for (final slot in day.slots)
      '${slot.hour}:${'${slot.minute}'.padLeft(2, '0')}',
  ];

  test('returns every day of the horizon, empty ones included', () {
    final days = buildBookingDays(availability(horizon: 5), 30, now: now);

    expect(days.map((d) => d.key), [
      '2026-11-12',
      '2026-11-13',
      '2026-11-14',
      '2026-11-15',
      '2026-11-16',
    ]);
    expect(days.every((d) => d.isEmpty), isTrue);
  });

  test('cuts a window on the step grid so the service ends inside it', () {
    final days = buildBookingDays(
      availability(
        windows: [(DateTime(2026, 11, 13, 9), DateTime(2026, 11, 13, 11))],
      ),
      60,
      now: now,
    );

    expect(times(days[1]), ['9:00', '9:30', '10:00']);
  });

  test('skips booked time and anything already started', () {
    final days = buildBookingDays(
      availability(
        windows: [(DateTime(2026, 11, 12, 7), DateTime(2026, 11, 12, 11))],
        busy: [(DateTime(2026, 11, 12, 9, 30), DateTime(2026, 11, 12, 10))],
      ),
      30,
      now: now,
    );

    // 8:10 now rounds up to 8:30; 9:30 is booked.
    expect(times(days[0]), ['8:30', '9:00', '10:00', '10:30']);
  });

  test('a long service does not fit across a booked gap', () {
    final days = buildBookingDays(
      availability(
        windows: [(DateTime(2026, 11, 13, 9), DateTime(2026, 11, 13, 12))],
        busy: [(DateTime(2026, 11, 13, 10), DateTime(2026, 11, 13, 10, 30))],
      ),
      90,
      now: now,
    );

    expect(times(days[1]), ['10:30']);
  });

  test('sorts the slots of several windows on the same day', () {
    final days = buildBookingDays(
      availability(
        windows: [
          (DateTime(2026, 11, 13, 14), DateTime(2026, 11, 13, 15)),
          (DateTime(2026, 11, 13, 9), DateTime(2026, 11, 13, 10)),
        ],
      ),
      60,
      now: now,
    );

    expect(times(days[1]), ['9:00', '14:00']);
  });
}
