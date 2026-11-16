// The lawyer's own open hours, as frontend/types/lawyer.ts
// MyAvailabilityResponse (backend GET /lawyers/me/availabilities).

import 'consultation.dart';

int _int(Object? value) => (value as num?)?.toInt() ?? 0;

DateTime _time(Object? value) => DateTime.parse(value as String).toLocal();

// A live booking inside one of the lawyer's windows. `withdrawable`:
// closing the window can still take it back (a request rejected, an
// accepted booking cancelled); false once it started or is past the
// cut-off.
class MyWindowBooking {
  MyWindowBooking.fromJson(Map<String, dynamic> json)
    : slug = json['slug'] as String,
      status = ConsultationStatus.parse(json['status']),
      startAt = _time(json['startAt']),
      endAt = _time(json['endAt']),
      withdrawable = json['withdrawable'] as bool? ?? false;

  final String slug;
  final ConsultationStatus status;
  final DateTime startAt;
  final DateTime endAt;
  final bool withdrawable;
}

// One open window (times are local).
class MyAvailabilityWindow {
  MyAvailabilityWindow.fromJson(Map<String, dynamic> json)
    : id = _int(json['id']),
      startAt = _time(json['startAt']),
      endAt = _time(json['endAt']),
      booked = [
        for (final booking in json['booked'] as List? ?? const [])
          MyWindowBooking.fromJson(booking as Map<String, dynamic>),
      ];

  final int id;
  final DateTime startAt;
  final DateTime endAt;
  // Live scheduled consultations inside it; while any, removing it means
  // taking them back (force-delete).
  final List<MyWindowBooking> booked;

  bool get isBooked => booked.isNotEmpty;

  // Some booking can't be taken back any more: the window can't go yet.
  bool get isLocked => booked.any((booking) => !booking.withdrawable);
}

// GET /lawyers/me/availabilities, and what every change answers.
class MyAvailability {
  MyAvailability.fromJson(Map<String, dynamic> json)
    : windows = [
        for (final window in json['windows'] as List? ?? const [])
          MyAvailabilityWindow.fromJson(window as Map<String, dynamic>),
      ],
      slotStepMinutes = _int(
        (json['rules'] as Map<String, dynamic>?)?['slotStepMinutes'],
      ),
      scheduleHorizonDays = _int(
        (json['rules'] as Map<String, dynamic>?)?['scheduleHorizonDays'],
      ),
      isListed = json['isListed'] as bool? ?? false;

  final List<MyAvailabilityWindow> windows;
  final int slotStepMinutes;
  final int scheduleHorizonDays;
  // Clients only see the hours once the profile is approved.
  final bool isListed;
}
