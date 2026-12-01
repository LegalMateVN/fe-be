import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/consultation.dart';
import 'package:legalmate/state/consultation_clock.dart';

import '../support/fakes_booking.dart';

// When a list or page reloads itself because the backend's scheduler moves
// a consultation on by the clock (consultation_clock.dart).
void main() {
  final now = DateTime(2026, 12, 1, 15, 50);

  // The rows come back in UTC; compare moments, not representations.
  void expectAt(DateTime? actual, DateTime expected) =>
      expect(actual?.toUtc(), expected.toUtc());

  ClientConsultation row(
    String status, {
    DateTime? startAt,
    DateTime? respondBy,
  }) => ClientConsultation.fromJson(
    consultationJson(
      status: status,
      startAt: startAt ?? DateTime(2026, 12, 1, 16),
      respondBy: respondBy,
      durationMinutes: 60,
    ),
  );

  test('a confirmed booking reloads just after it starts', () {
    expectAt(
      nextClockChange([row('confirmed')], now),
      DateTime(2026, 12, 1, 16).add(clockReloadDelay),
    );
  });

  test('a running consultation reloads just after its end', () {
    final running = row('in_progress', startAt: DateTime(2026, 12, 1, 15));
    expectAt(
      nextClockChange([running], now),
      DateTime(2026, 12, 1, 16).add(clockReloadDelay),
    );
  });

  test('a request reloads when the lawyer\'s time to answer runs out', () {
    final request = row(
      'requested',
      startAt: DateTime(2026, 12, 2, 8),
      respondBy: DateTime(2026, 12, 1, 18),
    );
    expectAt(
      nextClockChange([request], now),
      DateTime(2026, 12, 1, 18).add(clockReloadDelay),
    );
  });

  test('the earliest of several rows wins', () {
    final later = row('confirmed', startAt: DateTime(2026, 12, 2, 9));
    final sooner = row('confirmed', startAt: DateTime(2026, 12, 1, 16, 30));
    expectAt(
      nextClockChange([later, sooner], now),
      DateTime(2026, 12, 1, 16, 30).add(clockReloadDelay),
    );
  });

  test('past its moment it looks again every minute, for an hour', () {
    // Ended at 15:00; the room closes a few minutes later on the server.
    final closing = row('in_progress', startAt: DateTime(2026, 12, 1, 14));
    expectAt(
      nextClockChange([closing], now),
      now.add(clockRecheckInterval).add(clockReloadDelay),
    );
    final stuck = row('in_progress', startAt: DateTime(2026, 12, 1, 13));
    expect(nextClockChange([stuck], now), isNull);
  });

  test('finished rows never reload by themselves', () {
    for (final status in ['awaiting_summary', 'completed', 'cancelled']) {
      expect(nextClockChange([row(status)], now), isNull, reason: status);
    }
    expect(nextClockChange(const <ConsultationBase>[], now), isNull);
  });
}
