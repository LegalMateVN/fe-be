import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/booking.dart';
import 'package:legalmate/models/consultation.dart';
import 'package:legalmate/models/lawyer.dart';
import 'package:legalmate/state/booking_state.dart';

import '../support/app_harness.dart';
import '../support/fakes_booking.dart';

void main() {
  final now = DateTime(2026, 11, 12, 8);
  final tomorrow9 = DateTime(2026, 11, 13, 9);

  LawyerProfile profile({
    String status = 'offline',
    bool acceptingRequests = true,
    List<Map<String, dynamic>>? services,
  }) => LawyerProfile.fromJson(
    profileJson(
      status: status,
      acceptingRequests: acceptingRequests,
      services: services,
    ),
  );

  final availability = LawyerAvailability.fromJson(
    availabilityJson(windows: [(tomorrow9, DateTime(2026, 11, 13, 11))]),
  );

  final twoServices = [
    serviceJson(id: 10, allowInstant: false),
    serviceJson(id: 11, name: 'Call', allowsCall: true, durationMinutes: 60),
  ];

  group('resolveBooking', () {
    test('falls back to the mode\'s first service and first free day', () {
      final view = resolveBooking(
        const BookingState(),
        profile(services: twoServices),
        availability,
        now: now,
      );

      expect(view.service!.id, 10);
      expect(view.day!.key, '2026-11-13');
      expect(view.slot, isNull);
      expect(view.canSubmit, isFalse);
    });

    test('books a call only on a service that allows it', () {
      final lawyer = profile(services: twoServices);
      const wantsCall = BookingState(wantsCall: true);

      expect(
        resolveBooking(wantsCall, lawyer, availability, now: now).channel,
        ConsultationChannel.chat,
      );
      expect(
        resolveBooking(
          const BookingState(wantsCall: true, serviceId: 11),
          lawyer,
          availability,
          now: now,
        ).channel,
        ConsultationChannel.call,
      );
    });

    test('can submit once a time and a problem are picked', () {
      final view = resolveBooking(
        BookingState(pickedSlot: tomorrow9, problem: '  Land dispute '),
        profile(),
        availability,
        now: now,
      );

      expect(view.slot, tomorrow9);
      expect(view.endAt, DateTime(2026, 11, 13, 9, 30));
      expect(view.canSubmit, isTrue);
    });

    test('instant needs the lawyer available now and open to requests', () {
      const state = BookingState(
        mode: ConsultationMode.instant,
        problem: 'Help',
      );

      expect(
        resolveBooking(state, profile(), null, now: now).canSubmit,
        isFalse,
      );
      expect(
        resolveBooking(
          state,
          profile(status: 'available_now'),
          null,
          now: now,
        ).canSubmit,
        isTrue,
      );
      expect(
        resolveBooking(
          state,
          profile(status: 'available_now', acceptingRequests: false),
          null,
          now: now,
        ).canSubmit,
        isFalse,
      );
    });

    test('says when the prefilled time is gone', () {
      final taken = DateTime(2026, 11, 13, 15).toUtc();
      final state = BookingState(
        pickedSlot: taken,
        prefill: BookingPrefill(
          mode: ConsultationMode.scheduled,
          serviceId: 10,
          startAt: taken,
          origin: PrefillOrigin.assistant,
        ),
      );

      final view = resolveBooking(state, profile(), availability, now: now);
      expect(view.prefillSlotGone, isTrue);
      expect(view.slot, isNull);
    });
  });

  group('BookingController', () {
    late FakeBackend backend;
    late ProviderContainer container;
    const key = (slug: 'lawyer-a', prefill: null);

    setUp(() async {
      await resetTestPreferences();
      backend = FakeBackend()
        ..on(
          'GET /lawyers/lawyer-a/availability',
          (_) => FakeResponse.ok(
            availabilityJson(
              windows: [(tomorrow9, DateTime(2026, 11, 13, 11))],
            ),
          ),
        );
      container = testContainer(backend, MemorySessionStore());
    });

    tearDown(() => container.dispose());

    BookingController controller([BookingKey k = key]) =>
        container.read(bookingProvider(k).notifier);
    BookingState state([BookingKey k = key]) =>
        container.read(bookingProvider(k));

    test('opens on a prefill, its time matched as a local slot', () {
      final prefillKey = (
        slug: 'lawyer-a',
        prefill: BookingPrefill(
          mode: ConsultationMode.scheduled,
          serviceId: 11,
          startAt: tomorrow9.toUtc(),
          problem: 'From the assistant',
          channel: ConsultationChannel.call,
          origin: PrefillOrigin.assistant,
        ),
      );
      container.listen(bookingProvider(prefillKey), (_, _) {});

      final view = resolveBooking(
        state(prefillKey),
        profile(services: twoServices),
        availability,
        now: now,
      );
      expect(view.service!.id, 11);
      expect(view.slot, tomorrow9);
      expect(view.channel, ConsultationChannel.call);
      expect(view.prefillSlotGone, isFalse);
      expect(view.canSubmit, isTrue);
    });

    test('keeps the service across modes only when it fits both', () {
      container.listen(bookingProvider(key), (_, _) {});
      final services = profile(services: twoServices).services;

      controller().selectService(11);
      controller().setMode(ConsultationMode.instant, services);
      expect(state().serviceId, 11);

      controller().selectService(10);
      controller().setMode(ConsultationMode.instant, services);
      expect(state().serviceId, isNull);
    });

    test('books the picked time, clears the form, reloads the times', () async {
      backend.on(
        'POST /consultations',
        (_) => FakeResponse.ok(consultationJson(startAt: tomorrow9)),
      );
      container.listen(bookingProvider(key), (_, _) {});
      container.listen(lawyerAvailabilityProvider('lawyer-a'), (_, _) {});
      await container.read(lawyerAvailabilityProvider('lawyer-a').future);

      controller()
        ..pickSlot(tomorrow9)
        ..setProblem('  Land dispute  ');
      final view = resolveBooking(state(), profile(), availability, now: now);
      final booked = await controller().submit(view);
      await pumpEventQueue();

      expect(booked!.slug, 'c-1');
      final sent = backend.requestsTo('POST /consultations').single.data;
      expect(sent, {
        'serviceId': 10,
        'channel': 'chat',
        'startAt': tomorrow9.toUtc().toIso8601String(),
        'problemDescription': 'Land dispute',
      });
      expect(state().problem, isEmpty);
      expect(state().pickedSlot, isNull);
      expect(
        backend.requestsTo('GET /lawyers/lawyer-a/availability'),
        hasLength(2),
      );
    });

    test('sends an instant request without a time', () async {
      backend.on(
        'POST /consultations/instant',
        (_) => FakeResponse.ok(consultationJson(mode: 'instant')),
      );
      container.listen(bookingProvider(key), (_, _) {});
      final lawyer = profile(status: 'available_now');

      controller()
        ..setMode(ConsultationMode.instant, lawyer.services)
        ..setProblem('Now please');
      final booked = await controller().submit(
        resolveBooking(state(), lawyer, null, now: now),
      );

      expect(booked!.isWaitingInstant, isTrue);
      expect(backend.requestsTo('POST /consultations/instant').single.data, {
        'serviceId': 10,
        'channel': 'chat',
        'problemDescription': 'Now please',
      });
    });

    test('keeps the form and the backend\'s reason when refused', () async {
      backend.on(
        'POST /consultations',
        (_) => FakeResponse.error(400, 'Số dư ví không đủ'),
      );
      container.listen(bookingProvider(key), (_, _) {});

      controller()
        ..pickSlot(tomorrow9)
        ..setProblem('Land dispute');
      final booked = await controller().submit(
        resolveBooking(state(), profile(), availability, now: now),
      );

      expect(booked, isNull);
      expect(state().error!.message, 'Số dư ví không đủ');
      expect(state().submitting, isFalse);
      expect(state().problem, 'Land dispute');
    });
  });
}
