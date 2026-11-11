import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/booking.dart';
import '../models/consultation.dart';
import '../models/lawyer.dart';
import '../services/consultation_service.dart';
import '../services/core/api_exception.dart';
import '../utils/booking_slots.dart';
import 'auth_state.dart';
import 'consultation_state.dart';
import 'lawyer_state.dart';

final consultationServiceProvider = Provider(
  (ref) => ConsultationService(ref.watch(apiClientProvider)),
);

// The lawyer's open windows minus booked time; invalidated after every
// booking attempt, since a refused time may have just been taken.
final lawyerAvailabilityProvider = FutureProvider.autoDispose
    .family<LawyerAvailability, String>(
      (ref, slug) => ref.watch(consultationServiceProvider).availability(slug),
    );

List<LawyerService> servicesForMode(
  List<LawyerService> services,
  ConsultationMode mode,
) => [
  for (final service in services)
    if (mode == ConsultationMode.instant
        ? service.allowInstant
        : service.allowScheduled)
      service,
];

// What the client picked on the booking panel, as keys: they are resolved
// against the live services and free times by [resolveBooking].
class BookingState {
  const BookingState({
    this.mode = ConsultationMode.scheduled,
    this.serviceId,
    this.wantsCall = false,
    this.pickedDay,
    this.pickedSlot,
    this.problem = '',
    this.prefill,
    this.submitting = false,
    this.error,
  });

  final ConsultationMode mode;
  // Null = the mode's first service.
  final int? serviceId;
  // Writing plus a call; only honoured on a service that allows calls.
  final bool wantsCall;
  // dayKey of the picked day; null = the first day with a free time.
  final String? pickedDay;
  final DateTime? pickedSlot;
  final String problem;
  // What the panel was opened with (the AI's draft, "book again").
  final BookingPrefill? prefill;
  final bool submitting;
  final ApiException? error;

  BookingState copyWith({
    ConsultationMode? mode,
    int? Function()? serviceId,
    bool? wantsCall,
    String? Function()? pickedDay,
    DateTime? Function()? pickedSlot,
    String? problem,
    bool? submitting,
    ApiException? Function()? error,
  }) => BookingState(
    mode: mode ?? this.mode,
    serviceId: serviceId != null ? serviceId() : this.serviceId,
    wantsCall: wantsCall ?? this.wantsCall,
    pickedDay: pickedDay != null ? pickedDay() : this.pickedDay,
    pickedSlot: pickedSlot != null ? pickedSlot() : this.pickedSlot,
    problem: problem ?? this.problem,
    prefill: prefill,
    submitting: submitting ?? this.submitting,
    error: error != null ? error() : this.error,
  );
}

// The booking panel as shown: [BookingState] resolved against the lawyer's
// live services and free times, as LawyerBookingPanel does on the web.
class BookingView {
  const BookingView({
    required this.options,
    required this.days,
    required this.channel,
    required this.canSubmit,
    required this.prefillSlotGone,
    required this.instantReady,
    this.service,
    this.day,
    this.slot,
    this.rules,
  });

  // The services of the current mode.
  final List<LawyerService> options;
  final LawyerService? service;
  // Empty until the free times are in, and in instant mode.
  final List<BookingDay> days;
  final BookingDay? day;
  final DateTime? slot;
  final ConsultationChannel channel;
  final BookingRules? rules;
  // The lawyer takes instant requests right now.
  final bool instantReady;
  final bool canSubmit;
  // The prefilled time was taken (or never fitted) and nothing else is
  // picked yet: say so instead of silently showing another day.
  final bool prefillSlotGone;

  DateTime? get endAt => slot == null || service == null
      ? null
      : slot!.add(Duration(minutes: service!.durationMinutes));
}

BookingView resolveBooking(
  BookingState state,
  LawyerProfile lawyer,
  LawyerAvailability? availability, {
  DateTime? now,
}) {
  final options = servicesForMode(lawyer.services, state.mode);
  LawyerService? service;
  for (final item in options) {
    if (item.id == state.serviceId) service = item;
  }
  service ??= options.firstOrNull;

  final scheduled = state.mode == ConsultationMode.scheduled;
  final days = scheduled && availability != null && service != null
      ? buildBookingDays(availability, service.durationMinutes, now: now)
      : const <BookingDay>[];
  final day =
      days.where((d) => d.key == state.pickedDay && !d.isEmpty).firstOrNull ??
      days.where((d) => !d.isEmpty).firstOrNull;
  final slot = day?.slots
      .where((s) => _sameInstant(s, state.pickedSlot))
      .firstOrNull;

  final prefillStart = state.prefill?.startAt;
  final prefillSlotGone =
      scheduled &&
      prefillStart != null &&
      availability != null &&
      _sameInstant(state.pickedSlot, prefillStart) &&
      slot == null;

  final instantReady = lawyer.availability == AvailabilityStatus.availableNow;
  final canSubmit =
      !state.submitting &&
      lawyer.isAcceptingRequests &&
      service != null &&
      state.problem.trim().isNotEmpty &&
      (scheduled ? slot != null : instantReady);

  return BookingView(
    options: options,
    service: service,
    days: days,
    day: day,
    slot: slot,
    channel: service != null && service.allowsCall && state.wantsCall
        ? ConsultationChannel.call
        : ConsultationChannel.chat,
    rules: availability?.rules,
    instantReady: instantReady,
    canSubmit: canSubmit,
    prefillSlotGone: prefillSlotGone,
  );
}

// DateTime == also compares isUtc; a prefilled time arrives in UTC, the
// slots are local.
bool _sameInstant(DateTime? a, DateTime? b) =>
    a != null && b != null && a.isAtSameMomentAs(b);

typedef BookingKey = ({String slug, BookingPrefill? prefill});

final bookingProvider = NotifierProvider.autoDispose
    .family<BookingController, BookingState, BookingKey>(BookingController.new);

// The panel as shown, once the lawyer's profile is in (the free times may
// still be loading).
final bookingViewProvider = Provider.autoDispose
    .family<BookingView?, BookingKey>((ref, key) {
      final lawyer = ref.watch(lawyerProfileProvider(key.slug)).value;
      if (lawyer == null) return null;
      return resolveBooking(
        ref.watch(bookingProvider(key)),
        lawyer,
        ref.watch(lawyerAvailabilityProvider(key.slug)).value,
      );
    });

// The booking panel of one lawyer. The confirm step reads the wallet
// (walletSummaryProvider) and calls [submit].
class BookingController extends Notifier<BookingState> {
  BookingController(this.key);

  final BookingKey key;

  @override
  BookingState build() {
    final prefill = key.prefill;
    if (prefill == null) return const BookingState();
    return BookingState(
      mode: prefill.mode,
      serviceId: prefill.serviceId,
      wantsCall: prefill.channel == ConsultationChannel.call,
      pickedDay: prefill.startAt == null ? null : dayKey(prefill.startAt!),
      pickedSlot: prefill.startAt?.toLocal(),
      problem: prefill.problem,
      prefill: prefill,
    );
  }

  // Keeps the chosen service when it also fits the new mode; otherwise the
  // panel falls back to that mode's first service.
  void setMode(ConsultationMode mode, List<LawyerService> services) {
    final keep = servicesForMode(
      services,
      mode,
    ).any((service) => service.id == state.serviceId);
    state = state.copyWith(
      mode: mode,
      serviceId: keep ? null : () => null,
      error: () => null,
    );
  }

  // "Chọn" on a service card of the profile.
  void chooseService(LawyerService service) => state = state.copyWith(
    mode: service.allowScheduled
        ? ConsultationMode.scheduled
        : ConsultationMode.instant,
    serviceId: () => service.id,
    error: () => null,
  );

  void selectService(int serviceId) =>
      state = state.copyWith(serviceId: () => serviceId, error: () => null);

  void setWantsCall(bool wantsCall) =>
      state = state.copyWith(wantsCall: wantsCall);

  void pickDay(String key) => state = state.copyWith(
    pickedDay: () => key,
    pickedSlot: () => null,
    error: () => null,
  );

  void pickSlot(DateTime slot) =>
      state = state.copyWith(pickedSlot: () => slot, error: () => null);

  void setProblem(String problem) => state = state.copyWith(
    problem: problem.length > BookingPrefill.maxProblemLength
        ? problem.substring(0, BookingPrefill.maxProblemLength)
        : problem,
  );

  // Sends the booking [view] shows. Null when it was refused: the reason
  // is in `error`. Either way the free times are read again.
  Future<ClientConsultation?> submit(BookingView view) async {
    final service = view.service;
    if (state.submitting || service == null) return null;
    final scheduled = state.mode == ConsultationMode.scheduled;
    if (scheduled && view.slot == null) return null;
    state = state.copyWith(submitting: true, error: () => null);
    final consultations = ref.read(consultationServiceProvider);
    final problem = state.problem.trim();
    try {
      final booked = scheduled
          ? await consultations.book(
              serviceId: service.id,
              channel: view.channel,
              startAt: view.slot!,
              problemDescription: problem,
            )
          : await consultations.requestInstant(
              serviceId: service.id,
              channel: view.channel,
              problemDescription: problem,
            );
      if (!ref.mounted) return booked;
      state = state.copyWith(
        submitting: false,
        pickedSlot: () => null,
        problem: '',
      );
      // The "Lịch hẹn" tab, if it was open, has a new row.
      ref.invalidate(clientConsultationsProvider);
      return booked;
    } on ApiException catch (error) {
      if (ref.mounted) {
        state = state.copyWith(submitting: false, error: () => error);
      }
      return null;
    } finally {
      if (ref.mounted) ref.invalidate(lawyerAvailabilityProvider(key.slug));
    }
  }
}
