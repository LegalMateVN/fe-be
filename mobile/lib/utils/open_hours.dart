// Helpers for the lawyer's open-hours editor, as frontend/lib/lawyer-schedule.ts.
// Times are the phone's local time, like the booking panel
// (booking_slots.dart).

import 'booking_slots.dart' show dayKey;

// Today and the next horizonDays - 1 days (local midnights): every window
// on them ends within the backend's horizon (now + horizonDays).
List<DateTime> horizonDays(int horizonDays, {DateTime? now}) {
  final today = (now ?? DateTime.now()).toLocal();
  return [
    for (var i = 0; i < horizonDays; i++)
      DateTime(today.year, today.month, today.day + i),
  ];
}

// Minutes since midnight on the step grid, from 00:00 to 24:00.
List<int> timeOptions(int stepMinutes) {
  final step = stepMinutes <= 0 ? 30 : stepMinutes;
  return [for (var minutes = 0; minutes <= 1440; minutes += step) minutes];
}

// 510 -> "08:30"; 1440 -> "24:00".
String formatMinutes(int minutes) =>
    '${'${minutes ~/ 60}'.padLeft(2, '0')}:${'${minutes % 60}'.padLeft(2, '0')}';

// The same [start, end) on each picked day, earliest day first, as UTC
// ISO strings for the backend. 24:00 is the next midnight.
List<Map<String, String>> buildWindows(
  Iterable<DateTime> days,
  int startMinutes,
  int endMinutes,
) {
  final sorted = [...days]..sort();
  return [
    for (final day in sorted)
      {
        'startAt': DateTime(
          day.year,
          day.month,
          day.day,
          0,
          startMinutes,
        ).toUtc().toIso8601String(),
        'endAt': DateTime(
          day.year,
          day.month,
          day.day,
          0,
          endMinutes,
        ).toUtc().toIso8601String(),
      },
  ];
}

// Items grouped under the local day they start on, by dayKey.
Map<String, List<T>> groupByDay<T>(
  Iterable<T> items,
  DateTime Function(T) startOf,
) {
  final byDay = <String, List<T>>{};
  for (final item in items) {
    byDay.putIfAbsent(dayKey(startOf(item)), () => []).add(item);
  }
  return byDay;
}
