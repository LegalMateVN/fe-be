import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/widgets/ui/app_switch.dart';
import 'package:legalmate/models/account.dart';
import 'package:legalmate/models/auth_user.dart';
import 'package:legalmate/router/app_router.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/router/routes/lawyer_area_routes.dart';
import 'package:legalmate/screens/lawyer/lawyer_consultation_detail_screen.dart';

import '../support/app_harness.dart';
import '../support/fakes_lawyer_area.dart';

// The lawyer area of step 8a on a fake backend (the test device speaks
// English): the overview, the bookings tab, one consultation and the
// incoming instant request dialog.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late LawyerConsultationsStub lists;

  setUp(() async {
    await resetTestPreferences();
    backend = FakeBackend()
      ..on(
        'GET /notifications/unread-count',
        (_) => FakeResponse.ok({'count': 0}),
      )
      ..on(
        'GET /wallets/me',
        (_) => FakeResponse.ok({'balance': 1250000, 'pendingBalance': 0}),
      )
      ..on('GET /lawyers/me', (_) => FakeResponse.ok(myLawyerJson()))
      ..on(
        'GET /lawyer/earnings/summary',
        (_) => FakeResponse.ok(earningsSummaryJson()),
      );
    lists = LawyerConsultationsStub(backend);
    store = MemorySessionStore();
    signedInAs(backend, store, userJson(name: 'Le Hoang Nam', role: 'lawyer'));
  });

  ProviderContainer container(WidgetTester tester) =>
      ProviderScope.containerOf(tester.element(find.byType(Scaffold).first));

  Future<void> tapKey(WidgetTester tester, String key) async {
    await tester.ensureVisible(find.byKey(Key(key)));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(Key(key)));
    await tester.pumpAndSettle();
  }

  void stubDetail(Map<String, dynamic> detail) => backend.on(
    'GET /lawyer/consultations/${detail['slug']}',
    (_) => FakeResponse.ok(detail),
  );

  Future<void> openDetail(
    WidgetTester tester,
    Map<String, dynamic> detail, {
    double height = 2000,
  }) async {
    stubDetail(detail);
    await pumpTestApp(tester, backend, store, height: height);
    container(tester)
        .read(routerProvider)
        .push(Routes.lawyerConsultation(detail['slug']));
    await tester.pumpAndSettle();
  }

  group('the overview', () {
    testWidgets('shows the switch, the to-dos and the earnings', (
      tester,
    ) async {
      lists
        ..requests = [lawyerConsultationJson(slug: 'r-1')]
        ..inProgress = [
          lawyerConsultationJson(
            slug: 'now',
            status: 'in_progress',
            startAt: DateTime.now().subtract(const Duration(minutes: 10)),
          ),
        ]
        ..upcoming = [
          lawyerConsultationJson(slug: 'later', status: 'confirmed'),
        ]
        // Over, its room closed: the outcome is what the lawyer owes.
        ..awaitingSummary = [
          lawyerConsultationJson(
            slug: 'over',
            status: 'awaiting_summary',
            startAt: DateTime.now().subtract(const Duration(hours: 2)),
            canSubmitSummary: true,
          ),
        ];
      backend
        ..on(
          'GET /lawyer/earnings/summary',
          (_) => FakeResponse.ok(
            earningsSummaryJson(upcomingCount: 1, upcomingEarning: 270000),
          ),
        )
        ..on(
          'PATCH /lawyers/me/availability',
          (_) => FakeResponse.ok({'availabilityStatus': 'available_now'}),
        );
      await pumpTestApp(tester, backend, store, height: 2000);

      expect(find.text('Hello, Le Hoang Nam'), findsOneWidget);
      expect(find.text('Ready for instant consultations'), findsOneWidget);
      expect(find.text('1 request(s) waiting for your answer'), findsOneWidget);
      expect(
        find.text('1 consultation(s) over, waiting for your outcome'),
        findsOneWidget,
      );
      expect(find.text('1 accepted consultation(s)'), findsOneWidget);
      expect(find.textContaining('Next: Tran Thi B'), findsOneWidget);
      expect(find.text('₫1,250,000'), findsOneWidget);
      expect(find.text('₫270,000'), findsOneWidget);
      expect(find.byKey(const Key('lawyer.earnings.upcoming')), findsOneWidget);

      await tapKey(tester, 'lawyer.availableNow.switch');
      expect(backend.requestsTo('PATCH /lawyers/me/availability').single.data, {
        'availableNow': true,
      });
      expect(
        tester
            .widget<AppSwitch>(
              find.byKey(const Key('lawyer.availableNow.switch')),
            )
            .value,
        isTrue,
      );

      // A to-do opens the bookings tab on its filter: the one over under
      // "Outcome to send", the accepted one under "Upcoming".
      await tapKey(tester, 'lawyer.todo.outcome');
      expect(
        backend
            .requestsTo('GET /lawyer/consultations')
            .last
            .queryParameters['tab'],
        'awaiting_summary',
      );
      expect(find.byKey(const Key('consultation.over')), findsOneWidget);
      expect(find.text('Awaiting outcome'), findsOneWidget);
      expect(find.byKey(const Key('consultation.now')), findsNothing);
      expect(find.byKey(const Key('consultation.later')), findsNothing);
      await tapKey(tester, 'lawyerConsultations.tab.upcoming');
      expect(find.byKey(const Key('consultation.later')), findsOneWidget);
      expect(find.byKey(const Key('consultation.now')), findsNothing);
    });

    testWidgets('an offline lawyer cannot switch, and nothing waits', (
      tester,
    ) async {
      backend.on(
        'GET /lawyers/me',
        (_) => FakeResponse.ok(myLawyerJson(status: 'offline')),
      );
      await pumpTestApp(tester, backend, store, height: 2000);

      expect(
        tester
            .widget<AppSwitch>(
              find.byKey(const Key('lawyer.availableNow.switch')),
            )
            .onChanged,
        isNull,
      );
      expect(
        find.text(
          'You are offline. Pull to refresh or reopen the app to connect.',
        ),
        findsOneWidget,
      );
      expect(find.text('Nothing is waiting for you.'), findsOneWidget);
    });

    testWidgets('a refused switch says so and stays off', (tester) async {
      backend.on(
        'PATCH /lawyers/me/availability',
        (_) => FakeResponse.error(400, 'Your profile is not approved.'),
      );
      await pumpTestApp(tester, backend, store, height: 2000);

      await tapKey(tester, 'lawyer.availableNow.switch');
      expect(
        find.text('Could not change the status. Please try again.'),
        findsOneWidget,
      );
      expect(
        tester
            .widget<AppSwitch>(
              find.byKey(const Key('lawyer.availableNow.switch')),
            )
            .value,
        isFalse,
      );
    });
  });

  group('the bookings tab', () {
    testWidgets('lists requests, what is coming and the history', (
      tester,
    ) async {
      lists
        ..requests = [
          lawyerConsultationJson(
            slug: 'r-1',
            respondBy: DateTime(2026, 11, 19, 18),
          ),
        ]
        ..past = [
          lawyerConsultationJson(
            slug: 'old',
            status: 'completed',
            clientName: null,
          ),
        ];
      await pumpTestApp(tester, backend, store, height: 2000);
      await tester.tap(find.byKey(const Key('nav.Bookings')));
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('lawyer.availableNow')), findsOneWidget);
      expect(find.byKey(const Key('consultation.r-1')), findsOneWidget);
      expect(find.text('Answer by 18:00 19/11/2026'), findsOneWidget);
      expect(find.text('You earn'), findsOneWidget);
      expect(find.text('₫270,000'), findsOneWidget);

      await tapKey(tester, 'lawyerConsultations.tab.upcoming');
      expect(find.text('No upcoming consultations.'), findsOneWidget);

      await tapKey(tester, 'lawyerConsultations.tab.past');
      expect(find.byKey(const Key('consultation.old')), findsOneWidget);
      expect(find.text('Deleted account'), findsOneWidget);

      stubDetail(
        lawyerConsultationDetailJson(
          lawyerConsultationJson(slug: 'old', status: 'completed'),
        ),
      );
      await tapKey(tester, 'consultation.old');
      expect(find.byType(LawyerConsultationDetailScreen), findsOneWidget);
    });
  });

  group('one consultation', () {
    testWidgets('accepts a request', (tester) async {
      await openDetail(
        tester,
        lawyerConsultationDetailJson(lawyerConsultationJson()),
      );

      expect(find.text('Client'), findsOneWidget);
      expect(find.text('Tran Thi B'), findsOneWidget);
      expect(find.text('₫300,000'), findsOneWidget);
      expect(find.text('−₫30,000 (10% fee)'), findsOneWidget);
      expect(find.text('What the client needs advice on'), findsOneWidget);
      expect(
        find.textContaining('The client is waiting for your answer by'),
        findsOneWidget,
      );

      backend.on(
        'POST /lawyer/consultations/c-1/accept',
        (_) => FakeResponse.ok(
          lawyerConsultationDetailJson(
            lawyerConsultationJson(status: 'confirmed'),
          ),
        ),
      );
      await tapKey(tester, 'lawyerConsultation.accept');
      expect(
        backend.requestsTo('POST /lawyer/consultations/c-1/accept'),
        hasLength(1),
      );
      expect(
        find.textContaining('You accepted. The consultation starts on time'),
        findsOneWidget,
      );
      expect(find.byKey(const Key('lawyerConsultation.accept')), findsNothing);
      expect(
        find.byKey(const Key('lawyerConsultation.cancel')),
        findsOneWidget,
      );
    });

    testWidgets('a refused accept says why and shows what it is now', (
      tester,
    ) async {
      await openDetail(
        tester,
        lawyerConsultationDetailJson(lawyerConsultationJson()),
      );
      backend.on(
        'POST /lawyer/consultations/c-1/accept',
        (_) => FakeResponse.error(400, 'The request has expired.'),
      );
      stubDetail(
        lawyerConsultationDetailJson(
          lawyerConsultationJson(status: 'expired', canRespond: false),
        ),
      );
      await tapKey(tester, 'lawyerConsultation.accept');
      expect(find.text('The request has expired.'), findsOneWidget);
      expect(
        find.textContaining("The request was cancelled because it wasn't"),
        findsOneWidget,
      );
      expect(find.byKey(const Key('lawyerConsultation.accept')), findsNothing);
    });

    testWidgets('declines with an optional reason', (tester) async {
      await openDetail(
        tester,
        lawyerConsultationDetailJson(lawyerConsultationJson()),
      );
      backend.on(
        'POST /lawyer/consultations/c-1/reject',
        (_) => FakeResponse.ok(
          lawyerConsultationDetailJson(
            lawyerConsultationJson(
              status: 'rejected',
              cancelReason: 'Out of my field',
            ),
          ),
        ),
      );
      await tapKey(tester, 'lawyerConsultation.reject');
      expect(find.text('Decline this request?'), findsOneWidget);
      await tester.enterText(
        find.byKey(const Key('consultation.reason')),
        'Out of my field',
      );
      await tapKey(tester, 'lawyerConsultation.rejectConfirm');
      expect(
        backend.requestsTo('POST /lawyer/consultations/c-1/reject').single.data,
        {'reason': 'Out of my field'},
      );
      expect(
        find.text('You declined this request. The client was refunded.'),
        findsOneWidget,
      );
      expect(find.text('Reason: Out of my field'), findsOneWidget);
    });

    testWidgets('cancels an accepted booking only with a reason', (
      tester,
    ) async {
      await openDetail(
        tester,
        lawyerConsultationDetailJson(
          lawyerConsultationJson(status: 'confirmed'),
        ),
      );
      expect(
        find.text('Can be cancelled until 07:00 20/11/2026, fully refunded.'),
        findsOneWidget,
      );
      backend.on(
        'POST /lawyer/consultations/c-1/cancel',
        (_) => FakeResponse.ok(
          lawyerConsultationDetailJson(
            lawyerConsultationJson(
              status: 'cancelled',
              cancelledBy: 'lawyer',
              canCancel: false,
            ),
          ),
        ),
      );
      await tapKey(tester, 'lawyerConsultation.cancel');
      await tapKey(tester, 'lawyerConsultation.cancelConfirm');
      expect(find.text('Please tell the client why'), findsOneWidget);
      expect(
        backend.requestsTo('POST /lawyer/consultations/c-1/cancel'),
        isEmpty,
      );

      await tester.enterText(
        find.byKey(const Key('consultation.reason')),
        'Hospital',
      );
      await tapKey(tester, 'lawyerConsultation.cancelConfirm');
      expect(
        backend.requestsTo('POST /lawyer/consultations/c-1/cancel').single.data,
        {'reason': 'Hospital'},
      );
      expect(
        find.text('You cancelled this booking. The client was refunded.'),
        findsOneWidget,
      );
    });

    testWidgets('sends the outcome of a running consultation', (tester) async {
      final started = DateTime.now().subtract(const Duration(hours: 1));
      await openDetail(
        tester,
        lawyerConsultationDetailJson(
          lawyerConsultationJson(
            status: 'in_progress',
            channel: 'call',
            startAt: started,
          ),
        ),
      );
      expect(
        find.text(
          'The time is up. Send the outcome to complete the consultation '
          'and get your earning.',
        ),
        findsOneWidget,
      );
      expect(find.text('Call client'), findsOneWidget);

      backend.on(
        'POST /lawyer/consultations/c-1/summary',
        (_) => FakeResponse.ok(
          lawyerConsultationDetailJson({
            ...lawyerConsultationJson(
              status: 'completed',
              settlementStatus: 'released',
              startAt: started,
              settleAt: DateTime(2026, 11, 23, 10),
            ),
            'outcome': {
              'summary': 'Talked it through',
              'legalBasis': 'Civil Code art. 175',
              'recommendations': 'Write to the neighbour',
              'submittedAt': DateTime.now().toUtc().toIso8601String(),
            },
          }),
        ),
      );
      await tapKey(tester, 'lawyerConsultation.outcome');
      await tester.enterText(
        find.byKey(const Key('outcome.summary')),
        'Talked it through',
      );
      await tapKey(tester, 'outcome.submit');
      expect(find.text('Please fill in all three parts.'), findsOneWidget);

      await tester.enterText(
        find.byKey(const Key('outcome.legalBasis')),
        'Civil Code art. 175',
      );
      await tester.enterText(
        find.byKey(const Key('outcome.recommendations')),
        '  Write to the neighbour  ',
      );
      await tapKey(tester, 'outcome.submit');
      expect(
        backend
            .requestsTo('POST /lawyer/consultations/c-1/summary')
            .single
            .data,
        {
          'summary': 'Talked it through',
          'legalBasis': 'Civil Code art. 175',
          'recommendations': 'Write to the neighbour',
        },
      );
      expect(
        find.text(
          'Completed. ₫270,000 waits until 10:00 23/11/2026, then moves to '
          'your withdrawable balance.',
        ),
        findsOneWidget,
      );
      expect(find.byKey(const Key('consultation.outcome')), findsOneWidget);
      expect(find.byKey(const Key('lawyerConsultation.outcome')), findsNothing);
    });

    testWidgets("shows the client's dispute and review", (tester) async {
      await openDetail(
        tester,
        lawyerConsultationDetailJson(
          lawyerConsultationJson(
            status: 'completed',
            settlementStatus: 'partially_refunded',
          ),
          review: {
            'rating': 4,
            'comment': 'Clear advice',
            'isAnonymous': false,
            'isHidden': false,
            'createdAt': '2026-11-12T03:00:00.000Z',
            'updatedAt': '2026-11-12T03:00:00.000Z',
          },
          dispute: {
            'id': 7,
            'category': 'dispute_refund',
            'status': 'resolved',
            'description': 'The lawyer left early.',
            'adminNote': 'Half refunded.',
            'refundAmount': 150000,
            'createdAt': '2026-11-12T03:00:00.000Z',
            'resolvedAt': '2026-11-12T05:00:00.000Z',
          },
        ),
        height: 2600,
      );

      expect(
        find.textContaining('The dispute was partly upheld: ₫150,000'),
        findsOneWidget,
      );
      expect(find.text("The client's dispute"), findsOneWidget);
      expect(find.text('The lawyer left early.'), findsOneWidget);
      expect(find.text("The client's review"), findsOneWidget);
      expect(find.text('Clear advice'), findsOneWidget);
    });
  });

  group('an incoming instant request', () {
    Map<String, dynamic> ringing({
      String slug = 'now-1',
      String clientName = 'Tran Thi B',
    }) => lawyerConsultationJson(
      slug: slug,
      mode: 'instant',
      clientName: clientName,
      startAt: DateTime.now(),
      respondBy: DateTime.now().add(const Duration(seconds: 90)),
    );

    Finder inDialog(Finder finder) => find.descendant(
      of: find.byKey(const Key('instantRequest.dialog')),
      matching: finder,
    );

    testWidgets('rings on any page and opens the consultation once '
        'accepted', (tester) async {
      final started = lawyerConsultationDetailJson(
        lawyerConsultationJson(
          slug: 'now-1',
          mode: 'instant',
          status: 'in_progress',
          startAt: DateTime.now(),
        ),
      );
      lists.instant = [ringing()];
      stubDetail(started);
      backend.on(
        'POST /lawyer/consultations/now-1/accept',
        (_) => FakeResponse.ok(started),
      );
      await pumpTestApp(tester, backend, store, height: 2000);

      expect(find.byKey(const Key('instantRequest.dialog')), findsOneWidget);
      expect(find.text('Instant consultation request'), findsOneWidget);
      expect(
        find.textContaining('Tran Thi B wants a consultation now.'),
        findsOneWidget,
      );
      expect(
        tester
            .widget<Text>(
              inDialog(find.byKey(const Key('consultation.countdown'))),
            )
            .data,
        matches(RegExp(r'^1:[0-3]\d$')),
      );
      expect(inDialog(find.text('₫270,000')), findsOneWidget);
      expect(
        backend.requestsTo('GET /lawyer/consultations').first.queryParameters,
        allOf(containsPair('tab', 'requests'), containsPair('mode', 'instant')),
      );

      lists.instant = [];
      await tapKey(tester, 'instantRequest.accept');
      expect(
        backend.requestsTo('POST /lawyer/consultations/now-1/accept'),
        hasLength(1),
      );
      expect(find.byKey(const Key('instantRequest.dialog')), findsNothing);
      expect(find.byType(LawyerConsultationDetailScreen), findsOneWidget);
    });

    testWidgets('declines it', (tester) async {
      lists.instant = [ringing()];
      backend.on(
        'POST /lawyer/consultations/now-1/reject',
        (_) => FakeResponse.ok(
          lawyerConsultationDetailJson(
            lawyerConsultationJson(slug: 'now-1', status: 'rejected'),
          ),
        ),
      );
      await pumpTestApp(tester, backend, store, height: 2000);

      lists.instant = [];
      await tapKey(tester, 'instantRequest.reject');
      expect(
        backend
            .requestsTo('POST /lawyer/consultations/now-1/reject')
            .single
            .data,
        {'reason': ''},
      );
      expect(find.byKey(const Key('instantRequest.dialog')), findsNothing);
    });

    testWidgets('"later" closes it for good, a newer one still rings', (
      tester,
    ) async {
      lists.instant = [ringing()];
      await pumpTestApp(tester, backend, store, height: 2000);

      await tapKey(tester, 'instantRequest.later');
      expect(find.byKey(const Key('instantRequest.dialog')), findsNothing);

      // The next poll still lists it: no dialog again.
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('instantRequest.dialog')), findsNothing);

      lists.instant = [ringing(), ringing(slug: 'now-2', clientName: 'Pham C')];
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();
      expect(
        find.textContaining('Pham C wants a consultation now.'),
        findsOneWidget,
      );
    });

    testWidgets('closes by itself once the request is gone', (tester) async {
      lists.instant = [ringing()];
      await pumpTestApp(tester, backend, store, height: 2000);
      expect(find.byKey(const Key('instantRequest.dialog')), findsOneWidget);

      // Withdrawn by the client, or answered on another device.
      lists.instant = [];
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('instantRequest.dialog')), findsNothing);
    });
  });

  group('tapping a notification', () {
    AppNotification notification(String type, Map<String, dynamic> data) =>
        AppNotification.fromJson({
          'id': 1,
          'type': type,
          'title': '',
          'body': '',
          'data': data,
          'isRead': false,
          'createdAt': '2026-11-12T03:00:00.000Z',
        });

    test("opens the lawyer's consultation", () {
      for (final type in [
        'consultation_requested',
        'instant_request_incoming',
        'summary_required',
        'review_received',
        'dispute_opened',
        'report_resolved',
      ]) {
        expect(
          lawyerAreaNotificationTarget(
            notification(type, {'consultationSlug': 'c-1'}),
            UserRole.lawyer,
          ),
          Routes.lawyerConsultation('c-1'),
          reason: type,
        );
      }
    });

    test('opens the practice page for profile review answers', () {
      for (final type in [
        'verification_approved',
        'verification_rejected',
        'credential_update_approved',
        'credential_update_rejected',
      ]) {
        expect(
          lawyerAreaNotificationTarget(
            notification(type, const {}),
            UserRole.lawyer,
          ),
          Routes.lawyerPractice,
          reason: type,
        );
      }
    });

    test('leaves messages to the room unless the row predates it', () {
      expect(
        lawyerAreaNotificationTarget(
          notification('new_message', {
            'consultationSlug': 'c-1',
            'conversationSlug': 'room-1',
          }),
          UserRole.lawyer,
        ),
        isNull,
      );
      expect(
        lawyerAreaNotificationTarget(
          notification('call_missed', {'consultationSlug': 'c-1'}),
          UserRole.lawyer,
        ),
        Routes.lawyerConsultation('c-1'),
      );
      expect(
        lawyerAreaNotificationTarget(
          notification('withdrawal_paid', const {}),
          UserRole.lawyer,
        ),
        isNull,
      );
    });
  });
}
