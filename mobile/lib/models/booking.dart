import 'chat.dart';
import 'consultation.dart';

// Mirrors the booking shapes of frontend/types/lawyer.ts and
// frontend/lib/booking-prefill.ts (backend lawyer-directory.service.ts
// findAvailability).

class TimeRange {
  const TimeRange(this.startAt, this.endAt);

  final DateTime startAt;
  final DateTime endAt;

  factory TimeRange.fromJson(Map<String, dynamic> json) => TimeRange(
    DateTime.parse(json['startAt'] as String),
    DateTime.parse(json['endAt'] as String),
  );
}

// The PlatformSettings the booking panel works with and explains.
class BookingRules {
  const BookingRules({
    required this.slotStepMinutes,
    required this.scheduleHorizonDays,
    required this.requestResponseHours,
    required this.instantResponseSeconds,
    required this.cancelCutoffMinutes,
  });

  final int slotStepMinutes;
  final int scheduleHorizonDays;
  final int requestResponseHours;
  final int instantResponseSeconds;
  final int cancelCutoffMinutes;

  // How long the lawyer has to accept an instant request, rounded up.
  int get instantResponseMinutes => (instantResponseSeconds / 60).ceil();

  factory BookingRules.fromJson(Map<String, dynamic> json) => BookingRules(
    slotStepMinutes: (json['slotStepMinutes'] as num).toInt(),
    scheduleHorizonDays: (json['scheduleHorizonDays'] as num).toInt(),
    requestResponseHours: (json['requestResponseHours'] as num).toInt(),
    instantResponseSeconds: (json['instantResponseSeconds'] as num).toInt(),
    cancelCutoffMinutes: (json['cancelCutoffMinutes'] as num).toInt(),
  );
}

// GET /lawyers/:slug/availability: open windows and booked time for the
// next scheduleHorizonDays, plus the rules.
class LawyerAvailability {
  const LawyerAvailability({
    required this.windows,
    required this.busy,
    required this.rules,
  });

  final List<TimeRange> windows;
  final List<TimeRange> busy;
  final BookingRules rules;

  factory LawyerAvailability.fromJson(Map<String, dynamic> json) {
    List<TimeRange> ranges(Object? list) => [
      for (final range in list as List? ?? const [])
        TimeRange.fromJson(range as Map<String, dynamic>),
    ];
    return LawyerAvailability(
      windows: ranges(json['windows']),
      busy: ranges(json['busy']),
      rules: BookingRules.fromJson(json['rules'] as Map<String, dynamic>),
    );
  }
}

// Who filled the booking panel in, so it says the right thing above it.
enum PrefillOrigin { assistant, rebook }

// Choices the booking panel opens with: the AI assistant's draft (step 9c)
// or "book again" on a finished consultation. Only the choices travel; the
// panel reads the services and free times live, and POST /consultations
// checks everything again.
class BookingPrefill {
  const BookingPrefill({
    required this.mode,
    required this.serviceId,
    required this.origin,
    this.startAt,
    this.problem = '',
    this.channel = ConsultationChannel.chat,
  });

  final ConsultationMode mode;
  final int serviceId;
  // A scheduled booking's start; null for an instant one.
  final DateTime? startAt;
  final String problem;
  // Only a wish: resolved against the chosen package, which may not offer
  // calls.
  final ConsultationChannel channel;
  final PrefillOrigin origin;

  static const maxProblemLength = 2000;

  // Null when the draft has no valid service: the profile then opens as it
  // would from any other link.
  static BookingPrefill? fromDraft(BookingDraft draft) {
    final serviceId = draft.serviceId;
    if (serviceId == null || serviceId <= 0) return null;
    return BookingPrefill(
      mode: draft.instant
          ? ConsultationMode.instant
          : ConsultationMode.scheduled,
      serviceId: serviceId,
      startAt: draft.instant ? null : draft.startAt,
      problem: _clip(draft.problemDescription),
      origin: PrefillOrigin.assistant,
    );
  }

  // Null when the package is gone: the panel opens on its first option.
  static BookingPrefill? fromRebook(
    ConsultationRebook rebook,
    ConsultationChannel channel,
  ) {
    final serviceId = rebook.serviceId;
    if (serviceId == null || rebook.blockedReason != null) return null;
    return BookingPrefill(
      mode: rebook.mode,
      serviceId: serviceId,
      channel: channel,
      origin: PrefillOrigin.rebook,
    );
  }

  // Carried in the booking route's query, as bookingPrefillHref /
  // rebookHref on the web.
  Map<String, String> toQuery() => {
    'mode': mode.value,
    'service': '$serviceId',
    if (mode == ConsultationMode.scheduled && startAt != null)
      'start': startAt!.toUtc().toIso8601String(),
    if (problem.isNotEmpty) 'problem': problem,
    if (channel == ConsultationChannel.call) 'channel': channel.value,
    if (origin == PrefillOrigin.rebook) 'from': 'rebook',
  };

  // Anything malformed is ignored rather than half-applied, as
  // parseBookingPrefill on the web.
  static BookingPrefill? fromQuery(Map<String, String> query) {
    final serviceId = int.tryParse(query['service'] ?? '');
    if (serviceId == null || serviceId <= 0) return null;
    final mode = ConsultationMode.parse(query['mode']);
    return BookingPrefill(
      mode: mode,
      serviceId: serviceId,
      startAt: mode == ConsultationMode.scheduled
          ? DateTime.tryParse(query['start'] ?? '')
          : null,
      problem: _clip(query['problem'] ?? ''),
      channel: ConsultationChannel.parse(query['channel']),
      origin: query['from'] == 'rebook'
          ? PrefillOrigin.rebook
          : PrefillOrigin.assistant,
    );
  }

  static String _clip(String text) => text.length > maxProblemLength
      ? text.substring(0, maxProblemLength)
      : text;

  // A family key of the booking state, so compared by value.
  @override
  bool operator ==(Object other) =>
      other is BookingPrefill &&
      other.mode == mode &&
      other.serviceId == serviceId &&
      other.startAt == startAt &&
      other.problem == problem &&
      other.channel == channel &&
      other.origin == origin;

  @override
  int get hashCode =>
      Object.hash(mode, serviceId, startAt, problem, channel, origin);
}
