import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/screens/lawyer/lawyer_consultation_detail_screen.dart';
import 'package:legalmate/screens/wallet/withdraw_screen.dart';
import 'package:legalmate/widgets/ui/app_chip.dart';

import '../support/app_harness.dart';
import '../support/fakes_lawyer_area.dart';

// The lawyer's Earnings tab of step 8d on a fake backend (the test device
// speaks English): the figures, the rows by where their money sits, the
// filters, more as it scrolls, and the way to a consultation and to the
// withdrawal page.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  var rows = <Map<String, dynamic>>[];

  setUp(() async {
    await resetTestPreferences();
    rows = [
      earningsRowJson(slug: 'c-settled'),
      earningsRowJson(
        slug: 'c-released',
        settlementStatus: 'released',
        settleAt: DateTime(2026, 11, 20, 9),
      ),
      earningsRowJson(slug: 'c-gone', clientName: null),
      earningsRowJson(slug: 'c-new', feePercent: 7),
    ];
    backend = FakeBackend()
      ..on(
        'GET /notifications/unread-count',
        (_) => FakeResponse.ok({'count': 0}),
      )
      ..on(
        'GET /wallets/me',
        (_) => FakeResponse.ok({'balance': 1250000, 'pendingBalance': 270000}),
      )
      ..on('GET /lawyers/me', (_) => FakeResponse.ok(myLawyerJson()))
      ..on(
        'GET /lawyer/earnings/summary',
        (_) => FakeResponse.ok(
          earningsSummaryJson(upcomingCount: 2, upcomingEarning: 540000),
        ),
      )
      ..on('GET /lawyer/earnings', (_) => pagedResponse(rows));
    LawyerConsultationsStub(backend);
    store = MemorySessionStore();
    signedInAs(backend, store, userJson(name: 'Le Hoang Nam', role: 'lawyer'));
  });

  Future<void> openTab(WidgetTester tester) async {
    await pumpTestApp(tester, backend, store, height: 2000);
    await tester.tap(find.byKey(const Key('nav.Earnings')));
    await tester.pumpAndSettle();
  }

  Future<void> tapKey(WidgetTester tester, String key) async {
    await tester.ensureVisible(find.byKey(Key(key)));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(Key(key)));
    await tester.pumpAndSettle();
  }

  String? lastStatusFilter() => backend
      .requestsTo('GET /lawyer/earnings')
      .last
      .queryParameters['settlementStatus'];

  testWidgets('shows the figures and one row per consultation', (tester) async {
    await openTab(tester);

    final summary = find.byKey(const Key('earnings.summary'));
    expect(
      find.descendant(of: summary, matching: find.text('₫1,250,000')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: summary, matching: find.text('₫270,000')),
      findsOneWidget,
    );
    expect(
      find.text("Earnings still inside the client's dispute window."),
      findsOneWidget,
    );
    expect(find.text('₫5,000,000'), findsOneWidget);
    expect(find.text('From 12 completed consultation(s)'), findsOneWidget);
    expect(find.text('₫500,000'), findsOneWidget);
    expect(find.byKey(const Key('earnings.upcoming')), findsOneWidget);
    expect(find.textContaining('₫540,000'), findsOneWidget);

    // Every state: no filter sent.
    expect(lastStatusFilter(), isNull);
    expect(
      find.descendant(
        of: find.byKey(const Key('earnings.row.c-settled.state')),
        matching: find.text('In your wallet'),
      ),
      findsOneWidget,
    );
    expect(
      find.descendant(
        of: find.byKey(const Key('earnings.row.c-released.state')),
        matching: find.text('Dispute window running'),
      ),
      findsOneWidget,
    );
    // Only the released row says when it arrives.
    expect(find.textContaining('Arrives'), findsOneWidget);
    expect(
      find.text('Price ₫300,000 · fee ₫30,000 (10% fee)'),
      findsNWidgets(3),
    );
    // Hired while the new-lawyer fee ran.
    expect(
      find.text('Price ₫300,000 · fee ₫21,000 (7% fee · new-member offer)'),
      findsOneWidget,
    );
    expect(find.textContaining('Deleted account'), findsOneWidget);
  });

  testWidgets('says when the next waiting earning arrives', (tester) async {
    backend.on(
      'GET /lawyer/earnings/summary',
      (_) => FakeResponse.ok(
        earningsSummaryJson(nextSettleAt: DateTime(2026, 11, 20, 9)),
      ),
    );
    await openTab(tester);

    expect(find.text('The next one arrives 09:00 20/11/2026.'), findsOneWidget);
    expect(find.byKey(const Key('earnings.upcoming')), findsNothing);
  });

  testWidgets('a filter asks for its state, and an empty one says so', (
    tester,
  ) async {
    await openTab(tester);

    rows = [];
    await tapKey(tester, 'earnings.tab.partiallyRefunded');
    expect(lastStatusFilter(), 'partially_refunded');
    expect(find.text('No consultations here yet.'), findsOneWidget);

    rows = [earningsRowJson(slug: 'c-held', settlementStatus: 'held')];
    await tapKey(tester, 'earnings.tab.held');
    expect(lastStatusFilter(), 'held');
    expect(find.byKey(const Key('earnings.row.c-held')), findsOneWidget);

    // Back to "All": read again, with no filter.
    rows = [earningsRowJson(slug: 'c-settled')];
    await tapKey(tester, 'earnings.tab.all');
    expect(lastStatusFilter(), isNull);
    expect(find.byKey(const Key('earnings.row.c-settled')), findsOneWidget);
    expect(find.byKey(const Key('earnings.row.c-held')), findsNothing);
  });

  testWidgets('loads the next page as it scrolls', (tester) async {
    backend.on('GET /lawyer/earnings', (request) {
      final page = request.queryParameters['page'] as int;
      return pagedResponse(
        [for (var i = 0; i < 10; i++) earningsRowJson(slug: 'p$page-$i')],
        page: page,
        total: 20,
        limit: 10,
      );
    });
    await pumpTestApp(tester, backend, store);
    await tester.tap(find.byKey(const Key('nav.Earnings')));
    await tester.pumpAndSettle();

    await tester.scrollUntilVisible(
      find.byKey(const Key('earnings.row.p2-0')),
      400,
      scrollable: find.descendant(
        of: find.byKey(const Key('earnings.list')),
        matching: find.byType(Scrollable),
      ),
    );
    expect(
      backend
          .requestsTo('GET /lawyer/earnings')
          .map((r) => r.queryParameters['page']),
      [1, 2],
    );
  });

  testWidgets('a row opens its consultation', (tester) async {
    backend.on(
      'GET /lawyer/consultations/c-released',
      (_) => FakeResponse.ok(
        lawyerConsultationDetailJson(
          lawyerConsultationJson(
            slug: 'c-released',
            status: 'completed',
            settlementStatus: 'released',
          ),
        ),
      ),
    );
    await openTab(tester);

    await tapKey(tester, 'earnings.row.c-released');
    expect(find.byType(LawyerConsultationDetailScreen), findsOneWidget);
  });

  testWidgets('Withdraw opens the withdrawal page, and back reads again', (
    tester,
  ) async {
    await openTab(tester);
    final before = backend.requestsTo('GET /lawyer/earnings/summary').length;

    await tapKey(tester, 'earnings.withdraw');
    expect(find.byType(WithdrawScreen), findsOneWidget);
    await tester.tap(find.byKey(const Key('page.back')));
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('earnings.summary')), findsOneWidget);
    expect(
      backend.requestsTo('GET /lawyer/earnings/summary').length,
      greaterThan(before),
    );
  });

  testWidgets('a failed load can be retried', (tester) async {
    backend
      ..on(
        'GET /lawyer/earnings/summary',
        (_) => FakeResponse.error(500, 'Boom'),
      )
      ..on('GET /lawyer/earnings', (_) => FakeResponse.error(500, 'Boom'));
    await openTab(tester);
    expect(find.byKey(const Key('earnings.summary')), findsNothing);

    backend
      ..on(
        'GET /lawyer/earnings/summary',
        (_) => FakeResponse.ok(earningsSummaryJson()),
      )
      ..on('GET /lawyer/earnings', (_) => pagedResponse(rows));
    final retry = find.text('Try again');
    expect(retry, findsNWidgets(2));
    await tester.tap(retry.first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('earnings.summary')), findsOneWidget);
    expect(find.byKey(const Key('earnings.row.c-settled')), findsOneWidget);
  });

  testWidgets('the chosen filter stays across tabs', (tester) async {
    await openTab(tester);
    await tapKey(tester, 'earnings.tab.settled');
    await tester.tap(find.byKey(const Key('nav.Overview')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('nav.Earnings')));
    await tester.pumpAndSettle();
    expect(
      tester
          .widget<AppChip>(find.byKey(const Key('earnings.tab.settled')))
          .selected,
      isTrue,
    );
    expect(lastStatusFilter(), 'settled');
  });
}
