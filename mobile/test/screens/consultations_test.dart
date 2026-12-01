import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/account.dart';
import 'package:legalmate/models/auth_user.dart';
import 'package:legalmate/models/booking.dart';
import 'package:legalmate/router/app_router.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/router/routes/booking_routes.dart';
import 'package:legalmate/screens/booking/booking_screen.dart';
import 'package:legalmate/screens/invoices/invoice_pdf_screen.dart';
import 'package:legalmate/screens/messages/conversation_screen.dart';

import '../support/app_harness.dart';
import '../support/fakes_booking.dart';

// The client's "Lịch hẹn" tab and the rest of a consultation's page
// (step 4b) on a fake backend (the test device speaks English).
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;

  // A finished consultation the client can review, report and dispute.
  Map<String, dynamic> finished({
    Map<String, dynamic>? review,
    List<Map<String, dynamic>> reports = const [],
    bool canDispute = true,
  }) => {
    ...consultationDetailJson(
      consultationJson(
        status: 'completed',
        channel: 'call',
        startAt: DateTime(2026, 11, 3, 9),
        canCancel: false,
      ),
    ),
    'settlementStatus': 'held',
    'completedAt': iso(DateTime(2026, 11, 3, 9, 30)),
    'outcome': {
      'summary': 'Talked through the deposit.',
      'legalBasis': 'Civil Code art. 328',
      'recommendations': 'Send a written demand first.',
      'submittedAt': iso(DateTime(2026, 11, 3, 10)),
    },
    'review': review,
    'canReview': review == null,
    'rebook': {'serviceId': 10, 'mode': 'scheduled', 'blockedReason': null},
    'reports': reports,
    'canReport': true,
    'canDispute': canDispute,
    'disputeDeadline': iso(DateTime(2026, 11, 6, 9)),
  };

  setUp(() async {
    await resetTestPreferences();
    backend = FakeBackend()
      ..on(
        'GET /notifications/unread-count',
        (_) => FakeResponse.ok({'count': 0}),
      )
      ..on(
        'GET /wallets/me',
        (_) => FakeResponse.ok({'balance': 0, 'pendingBalance': 0}),
      );
    stubCatalog(backend);
    store = MemorySessionStore();
    signedInAs(backend, store, userJson());
  });

  ProviderContainer container(WidgetTester tester) =>
      ProviderScope.containerOf(tester.element(find.byType(Scaffold).first));

  Future<void> open(WidgetTester tester, String location) async {
    await pumpTestApp(tester, backend, store, height: 2000);
    container(tester).read(routerProvider).push(location);
    await tester.pumpAndSettle();
  }

  Future<void> tapKey(WidgetTester tester, String key) async {
    await tester.ensureVisible(find.byKey(Key(key)));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(Key(key)));
    await tester.pumpAndSettle();
  }

  group('the bookings tab', () {
    testWidgets('a booking left on screen moves on by itself when it starts', (
      tester,
    ) async {
      // The scheduler starts it on the server; no realtime event says so.
      var started = false;
      backend.on(
        'GET /consultations',
        (_) => pagedResponse([
          if (!started)
            consultationJson(
              slug: 'c-1',
              status: 'confirmed',
              startAt: DateTime.now().add(const Duration(seconds: 2)),
            ),
        ]),
      );
      await pumpTestApp(tester, backend, store, height: 2000);
      await tester.tap(find.byKey(const Key('nav.Bookings')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('consultation.c-1')), findsOneWidget);
      final reads = backend.requestsTo('GET /consultations').length;

      started = true;
      await tester.pump(const Duration(seconds: 8));
      await tester.pumpAndSettle();
      expect(backend.requestsTo('GET /consultations').length, reads + 1);
      expect(find.byKey(const Key('consultation.c-1')), findsNothing);
    });

    testWidgets('lists what is coming, what is on, what awaits, what is over', (
      tester,
    ) async {
      backend.on(
        'GET /consultations',
        (request) => pagedResponse(switch (request.queryParameters['tab']) {
          'past' => [
            consultationJson(
              slug: 'old',
              status: 'completed',
              canCancel: false,
            ),
          ],
          'in_progress' => [
            consultationJson(
              slug: 'now',
              status: 'in_progress',
              canCancel: false,
            ),
          ],
          'awaiting_summary' => [
            consultationJson(
              slug: 'over',
              status: 'awaiting_summary',
              canCancel: false,
            ),
          ],
          _ => [
            consultationJson(slug: 'c-1'),
            consultationJson(slug: 'c-2', status: 'confirmed'),
          ],
        }),
      );
      await pumpTestApp(tester, backend, store, height: 2000);

      await tester.tap(find.byKey(const Key('nav.Bookings')));
      await tester.pumpAndSettle();
      expect(find.text('My bookings'), findsOneWidget);
      expect(find.byKey(const Key('consultation.c-1')), findsOneWidget);
      expect(find.text('Awaiting confirmation'), findsOneWidget);
      expect(find.text('Confirmed'), findsOneWidget);
      expect(find.textContaining('Lawyer confirms by'), findsOneWidget);
      expect(
        backend.requestsTo('GET /consultations').last.queryParameters,
        containsPair('tab', 'upcoming'),
      );

      await tapKey(tester, 'consultations.tab.in_progress');
      expect(
        backend.requestsTo('GET /consultations').last.queryParameters,
        containsPair('tab', 'in_progress'),
      );
      expect(find.byKey(const Key('consultation.now')), findsOneWidget);
      expect(find.text('In progress'), findsWidgets);

      // Over, its room closed, the outcome still to come.
      await tapKey(tester, 'consultations.tab.awaiting_summary');
      expect(
        backend.requestsTo('GET /consultations').last.queryParameters,
        containsPair('tab', 'awaiting_summary'),
      );
      expect(find.byKey(const Key('consultation.over')), findsOneWidget);
      expect(find.text('Awaiting outcome'), findsWidgets);

      await tapKey(tester, 'consultations.tab.past');
      expect(
        backend.requestsTo('GET /consultations').last.queryParameters,
        containsPair('tab', 'past'),
      );
      expect(find.byKey(const Key('consultation.old')), findsOneWidget);
      expect(find.byKey(const Key('consultation.c-1')), findsNothing);
    });

    testWidgets('loads the next page while scrolling', (tester) async {
      backend.on('GET /consultations', (request) {
        final page = request.queryParameters['page'] as int;
        return pagedResponse(
          [
            for (var i = 0; i < 10; i++)
              consultationJson(slug: 'p$page-$i', status: 'confirmed'),
          ],
          page: page,
          total: 20,
          limit: 10,
        );
      });
      await pumpTestApp(tester, backend, store);
      await tester.tap(find.byKey(const Key('nav.Bookings')));
      await tester.pumpAndSettle();

      await tester.drag(
        find.byKey(const Key('consultations.list')),
        const Offset(0, -3000),
      );
      await tester.pumpAndSettle();
      expect(backend.requestsTo('GET /consultations'), hasLength(2));
      await tester.scrollUntilVisible(
        find.byKey(const Key('consultation.p2-9')),
        500,
        scrollable: find.descendant(
          of: find.byKey(const Key('consultations.list')),
          matching: find.byType(Scrollable),
        ),
      );
      expect(find.byKey(const Key('consultation.p2-9')), findsOneWidget);
    });

    testWidgets('an empty tab offers to book, a row opens its page', (
      tester,
    ) async {
      var empty = true;
      backend
        ..on(
          'GET /consultations',
          (_) => pagedResponse([if (!empty) consultationJson()]),
        )
        ..on(
          'GET /consultations/c-1',
          (_) => FakeResponse.ok(consultationDetailJson(consultationJson())),
        );
      await pumpTestApp(tester, backend, store, height: 2000);
      await tester.tap(find.byKey(const Key('nav.Bookings')));
      await tester.pumpAndSettle();
      expect(find.text('You have no upcoming bookings.'), findsOneWidget);

      // Pull to refresh picks up a new booking.
      empty = false;
      // Not awaited: it completes once the refresh has run, which needs
      // frames.
      unawaited(
        tester
            .state<RefreshIndicatorState>(find.byType(RefreshIndicator))
            .show(),
      );
      await tester.pumpAndSettle();
      expect(backend.requestsTo('GET /consultations'), hasLength(2));
      await tapKey(tester, 'consultation.c-1');
      expect(find.text('Consultation details'), findsOneWidget);
    });

    testWidgets('a guest is asked to sign in', (tester) async {
      store = MemorySessionStore();
      await pumpTestApp(tester, backend, store);
      await tester.tap(find.byKey(const Key('nav.Bookings')));
      await tester.pumpAndSettle();

      expect(find.text('Sign in to see your bookings.'), findsOneWidget);
      expect(backend.requestsTo('GET /consultations'), isEmpty);
    });
  });

  group('a finished consultation', () {
    testWidgets('shows the outcome and books the lawyer again', (tester) async {
      backend
        ..on('GET /consultations/c-1', (_) => FakeResponse.ok(finished()))
        ..on('GET /lawyers/lawyer-a', (_) => FakeResponse.ok(profileJson()))
        ..on(
          'GET /lawyers/lawyer-a/availability',
          (_) => FakeResponse.ok(availabilityJson()),
        );
      await open(tester, Routes.consultation('c-1'));

      expect(find.byKey(const Key('consultation.outcome')), findsOneWidget);
      expect(find.text('Civil Code art. 328'), findsOneWidget);
      // Over: the room is only there to read back, no call.
      expect(find.byKey(const Key('consultation.openChat')), findsOneWidget);
      expect(find.byKey(const Key('consultation.call')), findsNothing);

      await tapKey(tester, 'consultation.rebookOpen');
      final booking = tester.widget<BookingScreen>(find.byType(BookingScreen));
      expect(booking.slug, 'lawyer-a');
      expect(booking.prefill!.serviceId, 10);
      expect(booking.prefill!.origin, PrefillOrigin.rebook);
      expect(find.byKey(const Key('booking.prefilled')), findsOneWidget);
    });

    testWidgets('takes a review, then lets the client edit it', (tester) async {
      var review = <String, dynamic>{
        'rating': 4,
        'comment': 'Clear advice.',
        'isAnonymous': true,
        'isHidden': false,
        'createdAt': iso(DateTime(2026, 11, 4)),
        'updatedAt': iso(DateTime(2026, 11, 4)),
      };
      var reviewed = false;
      backend
        ..on(
          'GET /consultations/c-1',
          (_) => FakeResponse.ok(finished(review: reviewed ? review : null)),
        )
        ..on('POST /consultations/c-1/review', (_) {
          reviewed = true;
          return FakeResponse.ok(review);
        })
        ..on('PATCH /consultations/c-1/review', (_) {
          review = {...review, 'rating': 5};
          return FakeResponse.ok(review);
        });
      await open(tester, Routes.consultation('c-1'));

      expect(find.text('Rate the consultation'), findsOneWidget);
      await tapKey(tester, 'review.submit');
      expect(find.text('Please pick a number of stars'), findsOneWidget);
      expect(backend.requestsTo('POST /consultations/c-1/review'), isEmpty);

      await tapKey(tester, 'review.star.4');
      await tester.enterText(
        find.byKey(const Key('review.comment')),
        '  Clear advice.  ',
      );
      await tapKey(tester, 'review.anonymous');
      await tapKey(tester, 'review.submit');

      expect(backend.requestsTo('POST /consultations/c-1/review').single.data, {
        'rating': 4,
        'comment': 'Clear advice.',
        'isAnonymous': true,
      });
      expect(find.text('Your review'), findsOneWidget);
      expect(find.byKey(const Key('review.view')), findsOneWidget);
      expect(find.text('Anonymous'), findsOneWidget);

      await tester.tap(find.text('Edit'));
      await tester.pumpAndSettle();
      await tapKey(tester, 'review.star.5');
      await tapKey(tester, 'review.submit');
      expect(
        backend.requestsTo('PATCH /consultations/c-1/review').single.data,
        containsPair('rating', 5),
      );
      expect(find.text('5/5'), findsOneWidget);
      expect(find.byKey(const Key('review.submit')), findsNothing);
    });

    testWidgets('reports the lawyer, then disputes the consultation', (
      tester,
    ) async {
      var reports = <Map<String, dynamic>>[];
      backend
        ..on(
          'GET /consultations/c-1',
          (_) => FakeResponse.ok(
            finished(
              reports: reports,
              canDispute: !reports.any(
                (r) => r['category'] == 'dispute_refund',
              ),
            ),
          ),
        )
        ..on('POST /consultations/c-1/reports', (request) {
          final body = request.data as Map<String, dynamic>;
          final report = {
            'id': reports.length + 1,
            'category': body['category'],
            'status': 'open',
            'description': body['description'],
            'adminNote': null,
            'refundAmount': null,
            'createdAt': iso(DateTime(2026, 11, 4)),
            'resolvedAt': null,
          };
          reports = [report, ...reports];
          return FakeResponse.ok(report);
        });
      await open(tester, Routes.consultation('c-1'));
      expect(find.textContaining('you can dispute it until'), findsOneWidget);

      await tapKey(tester, 'consultation.report');
      await tapKey(tester, 'report.submit');
      expect(find.text('Please pick what it is about'), findsOneWidget);
      await tapKey(tester, 'report.category.quality');
      await tester.enterText(
        find.byKey(const Key('report.description')),
        'Too short',
      );
      await tapKey(tester, 'report.submit');
      expect(find.text('Please write at least 20 characters'), findsOneWidget);
      await tester.enterText(
        find.byKey(const Key('report.description')),
        'The lawyer did not answer my main question.',
      );
      await tapKey(tester, 'report.submit');

      expect(
        backend.requestsTo('POST /consultations/c-1/reports').single.data,
        {
          'category': 'quality',
          'description': 'The lawyer did not answer my main question.',
        },
      );
      // Filed under the lawyer reports, not with the disputes.
      expect(
        find.descendant(
          of: find.byKey(const Key('consultation.lawyerReports')),
          matching: find.byKey(const Key('report.1')),
        ),
        findsOneWidget,
      );
      expect(find.text('Quality of advice'), findsOneWidget);
      expect(find.text('Waiting'), findsOneWidget);

      await tapKey(tester, 'consultation.dispute');
      expect(find.text('Dispute the consultation'), findsOneWidget);
      await tester.enterText(
        find.byKey(const Key('report.description')),
        'Half of the time the lawyer was not there.',
      );
      await tapKey(tester, 'report.submit');
      expect(
        backend.requestsTo('POST /consultations/c-1/reports').last.data,
        containsPair('category', 'dispute_refund'),
      );
      expect(find.byKey(const Key('consultation.dispute')), findsNothing);
      expect(
        find.descendant(
          of: find.byKey(const Key('consultation.disputes')),
          matching: find.byKey(const Key('report.2')),
        ),
        findsOneWidget,
      );
    });

    testWidgets('a decided dispute shows the admin answer and the refund', (
      tester,
    ) async {
      backend.on(
        'GET /consultations/c-1',
        (_) => FakeResponse.ok(
          finished(
            canDispute: false,
            reports: [
              {
                'id': 3,
                'category': 'dispute_refund',
                'status': 'resolved',
                'description': 'The lawyer left early.',
                'adminNote': 'Half refunded.',
                'refundAmount': 150000,
                'createdAt': iso(DateTime(2026, 11, 4)),
                'resolvedAt': iso(DateTime(2026, 11, 5)),
              },
            ],
          ),
        ),
      );
      await open(tester, Routes.consultation('c-1'));

      expect(find.text('Handled'), findsOneWidget);
      expect(find.text('Refund dispute'), findsOneWidget);
      expect(find.text('Half refunded.'), findsOneWidget);
      expect(find.text('₫150,000 refunded to you'), findsOneWidget);
    });
  });

  testWidgets('lists the invoices, newest first, and opens one', (
    tester,
  ) async {
    backend
      ..on(
        'GET /consultations/c-1',
        (_) => FakeResponse.ok({
          ...finished(canDispute: false),
          'invoices': [
            {
              'series': '1K26TLM',
              'number': '00000002',
              'lookupCode': 'NEWCODE234',
              'issuedAt': iso(DateTime(2026, 11, 5)),
              'status': 'issued',
              'totalAmount': 150000,
            },
            {
              'series': '1K26TLM',
              'number': '00000001',
              'lookupCode': 'OLDCODE234',
              'issuedAt': iso(DateTime(2026, 11, 3)),
              'status': 'replaced',
              'totalAmount': 300000,
            },
          ],
        }),
      )
      ..on(
        'GET /invoices/lookup/NEWCODE234/pdf',
        (_) => FakeResponse.error(503, 'down'),
      );
    await open(tester, Routes.consultation('c-1'));

    expect(find.byKey(const Key('consultation.invoices')), findsOneWidget);
    expect(find.text('Series 1K26TLM · No. 00000002'), findsOneWidget);
    expect(find.text('Issued'), findsOneWidget);
    expect(find.text('Replaced'), findsOneWidget);
    expect(find.textContaining('₫150,000'), findsWidgets);

    await tapKey(tester, 'consultation.invoice.NEWCODE234');
    final screen = tester.widget<InvoicePdfScreen>(
      find.byType(InvoicePdfScreen),
    );
    expect(screen.lookupCode, 'NEWCODE234');
    expect(find.text('Series 1K26TLM · No. 00000002'), findsWidgets);
    // The PDF couldn't be fetched: the reason and a retry.
    expect(find.byKey(const Key('invoice.pdfFailed')), findsOneWidget);
  });

  testWidgets('a "chat + call" consultation in progress offers the call', (
    tester,
  ) async {
    backend.on(
      'GET /consultations/c-1',
      (_) => FakeResponse.ok(
        consultationDetailJson(
          consultationJson(
            status: 'in_progress',
            channel: 'call',
            canCancel: false,
          ),
        ),
      ),
    );
    await open(tester, Routes.consultation('c-1'));

    expect(find.byKey(const Key('consultation.call')), findsOneWidget);
    expect(find.byKey(const Key('consultation.rebook')), findsNothing);
    expect(find.byKey(const Key('consultation.review')), findsNothing);
    await tapKey(tester, 'consultation.openChat');
    expect(
      tester.widget<ConversationScreen>(find.byType(ConversationScreen)).slug,
      'room-1',
    );
  });

  // phase2-data-model.md §4, "Vắng mặt": still absent noShowCancelMinutes in,
  // the client may cancel with everything back.
  testWidgets('a lawyer who has not turned up can be given up on', (
    tester,
  ) async {
    final running = consultationJson(status: 'in_progress', canCancel: false);
    backend
      ..on(
        'GET /consultations/c-1',
        (_) => FakeResponse.ok({
          ...consultationDetailJson(running),
          'attendance': {
            'lawyerPresent': false,
            'cancelFrom': iso(
              DateTime.now().subtract(const Duration(minutes: 1)),
            ),
            'canCancel': true,
          },
        }),
      )
      ..on(
        'POST /consultations/c-1/cancel-absent',
        (_) => FakeResponse.ok({
          ...consultationDetailJson({
            ...running,
            'status': 'cancelled',
            'settlementStatus': 'refunded',
            'lawyerNoShow': true,
          }),
          'attendance': null,
        }),
      );
    await open(tester, Routes.consultation('c-1'));

    expect(find.byKey(const Key('consultation.absence')), findsOneWidget);
    expect(find.text('The lawyer has not turned up'), findsOneWidget);
    await tapKey(tester, 'consultation.absenceCancel');
    expect(
      find.text('Cancel because the lawyer did not turn up?'),
      findsOneWidget,
    );
    await tester.tap(find.text('Cancel and refund').last);
    await tester.pumpAndSettle();

    expect(
      backend.requestsTo('POST /consultations/c-1/cancel-absent'),
      hasLength(1),
    );
    expect(find.byKey(const Key('consultation.absence')), findsNothing);
    expect(
      find.text('The lawyer did not turn up, so the booking was cancelled.'),
      findsOneWidget,
    );
  });

  testWidgets('before the wait is over the card only says when', (
    tester,
  ) async {
    backend.on(
      'GET /consultations/c-1',
      (_) => FakeResponse.ok({
        ...consultationDetailJson(
          consultationJson(status: 'in_progress', canCancel: false),
        ),
        'attendance': {
          'lawyerPresent': false,
          'cancelFrom': iso(DateTime.now().add(const Duration(hours: 1))),
          'canCancel': false,
        },
      }),
    );
    await open(tester, Routes.consultation('c-1'));
    expect(find.byKey(const Key('consultation.absence')), findsOneWidget);
    expect(find.byKey(const Key('consultation.absenceCancel')), findsNothing);
  });

  test('consultation notifications open the consultation for a client', () {
    AppNotification notification(String type, [String? slug]) =>
        AppNotification.fromJson({
          'id': 1,
          'type': type,
          'data': {'consultationSlug': ?slug},
          'createdAt': iso(DateTime(2026, 11, 4)),
          'readAt': null,
        });

    expect(
      bookingNotificationTarget(
        notification('consultation_confirmed', 'c-1'),
        UserRole.user,
      ),
      '/consultations/c-1',
    );
    expect(
      bookingNotificationTarget(
        notification('dispute_resolved', 'c-1'),
        UserRole.user,
      ),
      '/consultations/c-1',
    );
    // Messages are the inbox's (Hùng), the rest stays on the list.
    expect(
      bookingNotificationTarget(
        notification('new_message', 'c-1'),
        UserRole.user,
      ),
      isNull,
    );
    expect(
      bookingNotificationTarget(notification('topup_succeeded'), UserRole.user),
      isNull,
    );
  });
}
