import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/booking.dart';
import 'package:legalmate/models/consultation.dart';
import 'package:legalmate/router/app_router.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/widgets/ui/app_button.dart';

import '../support/app_harness.dart';
import '../support/fakes_booking.dart';

// Booking a lawyer and following the request (step 4a) on a fake backend
// (the test device speaks English). Times are relative to now: the slots
// are built from the real clock.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;

  final today = DateTime.now();
  DateTime tomorrowAt(int hour, [int minute = 0]) =>
      DateTime(today.year, today.month, today.day + 1, hour, minute);

  final services = [
    serviceJson(),
    serviceJson(
      id: 11,
      name: 'Contract review call',
      allowsCall: true,
      durationMinutes: 60,
      price: 500000,
      allowInstant: false,
    ),
  ];

  void stubLawyer({String status = 'offline'}) => backend
    ..on(
      'GET /lawyers/lawyer-a',
      (_) => FakeResponse.ok(profileJson(status: status, services: services)),
    )
    ..on(
      'GET /lawyers/lawyer-a/availability',
      (_) => FakeResponse.ok(
        availabilityJson(windows: [(tomorrowAt(9), tomorrowAt(11))]),
      ),
    );

  void stubWallet(int balance) => backend.on(
    'GET /wallets/me',
    (_) => FakeResponse.ok({'balance': balance, 'pendingBalance': 0}),
  );

  void stubDetail(Map<String, dynamic> row) => backend.on(
    'GET /consultations/c-1',
    (_) => FakeResponse.ok(consultationDetailJson(row)),
  );

  setUp(() async {
    await resetTestPreferences();
    backend = FakeBackend()
      ..on(
        'GET /notifications/unread-count',
        (_) => FakeResponse.ok({'count': 0}),
      );
    stubCatalog(backend);
    store = MemorySessionStore();
    signedInAs(backend, store, userJson());
    stubLawyer();
    stubWallet(1000000);
  });

  Future<void> open(WidgetTester tester, String location) async {
    await pumpTestApp(tester, backend, store, height: 2000);
    ProviderScope.containerOf(tester.element(find.byType(Scaffold).first))
        .read(routerProvider)
        .push(location);
    await tester.pumpAndSettle();
  }

  bool enabled(WidgetTester tester, String key) =>
      tester.widget<AppButton>(find.byKey(Key(key))).onPressed != null;

  Future<void> tapKey(WidgetTester tester, String key) async {
    await tester.tap(find.byKey(Key(key)));
    await tester.pumpAndSettle();
  }

  testWidgets('books a call at a free time, paid from the wallet', (
    tester,
  ) async {
    final start = tomorrowAt(9, 30);
    backend.on(
      'POST /consultations',
      (_) => FakeResponse.ok(
        consultationJson(startAt: start, channel: 'call', durationMinutes: 60),
      ),
    );
    stubDetail(
      consultationJson(startAt: start, channel: 'call', durationMinutes: 60),
    );
    await open(tester, Routes.booking('lawyer-a'));

    expect(find.text('Good to know'), findsOneWidget);
    expect(enabled(tester, 'booking.submit'), isFalse);

    await tapKey(tester, 'booking.service.11');
    // Calls come with the service (§3.1): nothing to pick.
    expect(find.byKey(const Key('segment.true')), findsNothing);
    // 60 minutes in a 9:00-11:00 window.
    expect(find.byKey(const Key('booking.slot.10:30')), findsNothing);
    await tapKey(tester, 'booking.slot.09:30');
    await tester.enterText(
      find.byKey(const Key('booking.problem')),
      'Review my rental contract',
    );
    await tester.pump();
    expect(find.text('25/2000'), findsOneWidget);
    expect(enabled(tester, 'booking.submit'), isTrue);

    await tapKey(tester, 'booking.submit');
    expect(find.text('Confirm your booking'), findsOneWidget);
    expect(find.text('Chat + call · 60 min'), findsWidgets);
    expect(
      tester.widget<Text>(find.byKey(const Key('booking.balance'))).data,
      '₫1,000,000',
    );
    expect(find.text('₫500,000'), findsWidgets);

    await tapKey(tester, 'booking.confirm');
    expect(find.byKey(const Key('booking.sent')), findsOneWidget);
    expect(backend.requestsTo('POST /consultations').single.data, {
      'serviceId': 11,
      'startAt': start.toUtc().toIso8601String(),
      'problemDescription': 'Review my rental contract',
    });
    // The booked time is read again.
    expect(
      backend.requestsTo('GET /lawyers/lawyer-a/availability'),
      hasLength(2),
    );

    await tapKey(tester, 'booking.viewConsultation');
    expect(find.text('Consultation details'), findsOneWidget);
    expect(find.text('Awaiting confirmation'), findsOneWidget);
    expect(find.byKey(const Key('consultation.cancel')), findsOneWidget);
  });

  testWidgets('a short wallet sends the client to top up instead', (
    tester,
  ) async {
    stubWallet(100000);
    await open(tester, Routes.booking('lawyer-a'));

    await tapKey(tester, 'booking.slot.09:00');
    await tester.enterText(find.byKey(const Key('booking.problem')), 'Help');
    await tester.pump();
    await tapKey(tester, 'booking.submit');

    expect(find.text('Your wallet is short by ₫200,000.'), findsOneWidget);
    expect(enabled(tester, 'booking.confirm'), isFalse);

    await tapKey(tester, 'booking.topUp');
    expect(find.text('Top up'), findsOneWidget);
    expect(backend.requestsTo('POST /consultations'), isEmpty);
  });

  testWidgets('a refused booking keeps the form and says why', (tester) async {
    backend.on(
      'POST /consultations',
      (_) => FakeResponse.error(409, 'This time was just taken.'),
    );
    await open(tester, Routes.booking('lawyer-a'));

    await tapKey(tester, 'booking.slot.09:00');
    await tester.enterText(find.byKey(const Key('booking.problem')), 'Help');
    await tester.pump();
    await tapKey(tester, 'booking.submit');
    await tapKey(tester, 'booking.confirm');

    expect(find.text('This time was just taken.'), findsOneWidget);
    expect(find.byKey(const Key('booking.sent')), findsNothing);
    expect(
      backend.requestsTo('GET /lawyers/lawyer-a/availability'),
      hasLength(2),
    );
  });

  group('consult now', () {
    Map<String, dynamic> ringing() => consultationJson(
      mode: 'instant',
      startAt: DateTime.now(),
      respondBy: DateTime.now().add(const Duration(seconds: 90)),
    );

    testWidgets('waits for the lawyer with a countdown, then sees them '
        'accept', (tester) async {
      stubLawyer(status: 'available_now');
      backend.on(
        'POST /consultations/instant',
        (_) => FakeResponse.ok(ringing()),
      );
      stubDetail(ringing());
      await open(tester, Routes.booking('lawyer-a'));

      await tapKey(tester, 'segment.${ConsultationMode.instant}');
      // The call-only service doesn't take instant requests.
      expect(find.byKey(const Key('booking.service.11')), findsNothing);
      expect(
        find.text('The lawyer is available and will respond within 2 min.'),
        findsOneWidget,
      );
      await tester.enterText(
        find.byKey(const Key('booking.problem')),
        'Police called me in',
      );
      await tester.pump();
      await tapKey(tester, 'booking.submit');
      expect(find.text('Confirm your instant request'), findsOneWidget);
      expect(find.text('As soon as the lawyer accepts'), findsWidgets);

      await tapKey(tester, 'booking.confirm');
      expect(backend.requestsTo('POST /consultations/instant').single.data, {
        'serviceId': 10,
        'problemDescription': 'Police called me in',
      });
      expect(find.text('Consultation details'), findsOneWidget);
      final countdown = tester.widget<Text>(
        find.byKey(const Key('consultation.countdown')),
      );
      expect(countdown.data, matches(RegExp(r'^1:[0-3]\d$')));
      expect(find.text('Withdraw request'), findsOneWidget);
      expect(
        find.text(
          'You can withdraw the request until the lawyer accepts it, '
          'for a full refund.',
        ),
        findsOneWidget,
      );

      // The page checks again every few seconds while it rings.
      stubDetail(
        consultationJson(
          mode: 'instant',
          status: 'confirmed',
          startAt: DateTime.now(),
          canCancel: false,
        ),
      );
      await tester.pump(const Duration(seconds: 3));
      await tester.pumpAndSettle();
      expect(find.text('Confirmed'), findsOneWidget);
      expect(find.byKey(const Key('consultation.countdown')), findsNothing);
      expect(find.byKey(const Key('consultation.cancel')), findsNothing);
    });

    testWidgets('withdraws the request with a reason', (tester) async {
      stubDetail(ringing());
      backend.on(
        'POST /consultations/c-1/cancel',
        (_) => FakeResponse.ok(
          consultationDetailJson(
            consultationJson(
              mode: 'instant',
              status: 'cancelled',
              cancelledBy: 'client',
              canCancel: false,
            ),
          ),
        ),
      );
      await open(tester, Routes.consultation('c-1'));

      await tapKey(tester, 'consultation.cancel');
      expect(find.text('Withdraw this instant request?'), findsOneWidget);
      await tester.enterText(
        find.byKey(const Key('consultation.cancelReason')),
        'Found help elsewhere',
      );
      await tapKey(tester, 'consultation.cancelConfirm');

      expect(backend.requestsTo('POST /consultations/c-1/cancel').single.data, {
        'reason': 'Found help elsewhere',
      });
      expect(find.text('You cancelled this booking.'), findsOneWidget);
      expect(
        find.text('₫300,000 was refunded to your wallet.'),
        findsOneWidget,
      );
      expect(find.byKey(const Key('consultation.cancel')), findsNothing);
    });

    testWidgets('an unanswered request points to other lawyers', (
      tester,
    ) async {
      stubDetail(
        consultationJson(mode: 'instant', status: 'expired', canCancel: false),
      );
      await open(tester, Routes.consultation('c-1'));

      expect(
        find.text("The lawyer didn't accept the request in time."),
        findsOneWidget,
      );
      await tapKey(tester, 'consultation.findAnother');
      expect(find.text('Find a lawyer'), findsOneWidget);
      expect(
        backend.requestsTo('GET /lawyers').last.queryParameters,
        containsPair('availableNow', true),
      );
    });
  });

  group('prefilled', () {
    String prefilled(DateTime start) => Routes.booking(
      'lawyer-a',
      query: BookingPrefill(
        mode: ConsultationMode.scheduled,
        serviceId: 10,
        startAt: start.toUtc(),
        problem: 'My landlord keeps the deposit.',
        origin: PrefillOrigin.assistant,
      ).toQuery(),
    );

    testWidgets('by the AI assistant, ready to send', (tester) async {
      await open(tester, prefilled(tomorrowAt(10)));

      expect(
        find.text(
          'The AI assistant filled this in from your conversation. '
          'Check it, then book.',
        ),
        findsOneWidget,
      );
      expect(find.text('My landlord keeps the deposit.'), findsOneWidget);
      expect(find.byKey(const Key('booking.prefillGone')), findsNothing);
      expect(enabled(tester, 'booking.submit'), isTrue);
    });

    testWidgets('says when the picked time was taken meanwhile', (
      tester,
    ) async {
      await open(tester, prefilled(tomorrowAt(15)));

      expect(find.byKey(const Key('booking.prefillGone')), findsOneWidget);
      expect(enabled(tester, 'booking.submit'), isFalse);
    });
  });

  testWidgets('a guest is asked to sign in before seeing a booking', (
    tester,
  ) async {
    store = MemorySessionStore();
    await open(tester, Routes.consultation('c-1'));

    expect(find.text('Sign in to see your bookings.'), findsOneWidget);
    expect(backend.requestsTo('GET /consultations/c-1'), isEmpty);
  });
}
