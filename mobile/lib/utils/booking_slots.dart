import 'package:intl/intl.dart';

import '../models/booking.dart';

// One day of the booking panel's date strip.
class BookingDay {
  const BookingDay(this.date, this.slots);

  // Local midnight.
  final DateTime date;
  // Local start times, earliest first.
  final List<DateTime> slots;

  String get key => dayKey(date);
  bool get isEmpty => slots.isEmpty;
}

// Local "YYYY-MM-DD", stable for selection.
String dayKey(DateTime date) {
  final local = date.toLocal();
  final month = '${local.month}'.padLeft(2, '0');
  final day = '${local.day}'.padLeft(2, '0');
  return '${local.year}-$month-$day';
}

// Start times a service of `durationMinutes` can be booked at, as
// buildBookingDays in frontend/lib/booking-slots.ts: inside an open window,
// on the slotStepMinutes grid, ending by the window's end, not overlapping
// booked time, and in the future (phase2-data-model.md §3.1 — windows
// aren't pre-cut, so every duration fits). Every day of the horizon is
// returned, empty ones included, so the strip doesn't jump.
//
// The grid is counted from the epoch: with a 30-minute step that lands on
// :00 and :30 in Vietnam (UTC+7, a whole-hour offset).
List<BookingDay> buildBookingDays(
  LawyerAvailability availability,
  int durationMinutes, {
  DateTime? now,
}) {
  final current = (now ?? DateTime.now()).toLocal();
  final stepMs = availability.rules.slotStepMinutes * 60000;
  final durationMs = durationMinutes * 60000;
  final busy = [
    for (final range in availability.busy)
      (
        start: range.startAt.millisecondsSinceEpoch,
        end: range.endAt.millisecondsSinceEpoch,
      ),
  ];

  final slotsByDay = <String, List<DateTime>>{};
  if (stepMs > 0 && durationMs > 0) {
    for (final window in availability.windows) {
      final windowStart = window.startAt.millisecondsSinceEpoch;
      final from = windowStart > current.millisecondsSinceEpoch
          ? windowStart
          : current.millisecondsSinceEpoch;
      final windowEnd = window.endAt.millisecondsSinceEpoch;
      for (
        var start = (from / stepMs).ceil() * stepMs;
        start + durationMs <= windowEnd;
        start += stepMs
      ) {
        final end = start + durationMs;
        if (busy.any((range) => start < range.end && range.start < end)) {
          continue;
        }
        final slot = DateTime.fromMillisecondsSinceEpoch(start);
        slotsByDay.putIfAbsent(dayKey(slot), () => []).add(slot);
      }
    }
  }
  for (final slots in slotsByDay.values) {
    slots.sort();
  }

  return [
    for (var i = 0; i < availability.rules.scheduleHorizonDays; i++)
      () {
        final date = DateTime(current.year, current.month, current.day + i);
        return BookingDay(date, slotsByDay[dayKey(date)] ?? const []);
      }(),
  ];
}

// "10:00 – 11:00, Thứ Tư, 28/10/2026", as formatConsultationTime on the web.
String formatConsultationTime(DateTime start, DateTime end, String locale) {
  final time = DateFormat.Hm(locale);
  final day = DateFormat('EEEE, dd/MM/yyyy', locale);
  return '${time.format(start.toLocal())} – ${time.format(end.toLocal())}, '
      '${day.format(start.toLocal())}';
}
