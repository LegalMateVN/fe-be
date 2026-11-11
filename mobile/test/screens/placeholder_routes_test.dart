import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';

// The pages of steps 4-10 are wired before they exist (mobile-app.md
// §11.2): every account menu entry and tab opens its placeholder, or its
// page once built (the wallet, step 5).
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;

  setUp(() async {
    await resetTestPreferences();
    backend = FakeBackend()
      ..on(
        'GET /wallets/me',
        (_) => FakeResponse.ok({'balance': 0, 'pendingBalance': 0}),
      )
      ..on(
        'GET /notifications/unread-count',
        (_) => FakeResponse.ok({'count': 0}),
      )
      ..on('GET /wallets/me/transactions', (_) => pagedResponse(const []));
    stubCatalog(backend);
    store = MemorySessionStore();
  });

  Future<void> openMenuEntry(WidgetTester tester, String key) async {
    await tester.tap(find.byKey(const Key('nav.Account')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(Key(key)));
    await tester.pumpAndSettle();
  }

  testWidgets('a client opens the wallet and the inbox from the account', (
    tester,
  ) async {
    signedInAs(backend, store, userJson());
    await pumpTestApp(tester, backend, store, height: 1400);

    // The wallet is built (step 5).
    await openMenuEntry(tester, 'account.walletMenu');
    expect(find.text('My wallet'), findsOneWidget);
    expect(find.text('Available balance'), findsOneWidget);

    await tester.tap(find.byKey(const Key('page.back')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('account.messages')));
    await tester.pumpAndSettle();
    expect(find.text('Messages'), findsOneWidget);
    expect(find.text('On its way'), findsOneWidget);
  });

  testWidgets('a lawyer opens the practice, services and schedule pages', (
    tester,
  ) async {
    signedInAs(backend, store, userJson(role: 'lawyer'));
    await pumpTestApp(tester, backend, store, height: 1400);

    final pages = {
      'account.practice': 'Practice profile',
      'account.services': 'Services',
      'account.schedule': 'Open hours',
    };
    for (final entry in pages.entries) {
      await openMenuEntry(tester, entry.key);
      expect(find.text(entry.value), findsOneWidget);
      expect(find.text('On its way'), findsOneWidget);
      await tester.tap(find.byKey(const Key('page.back')));
      await tester.pumpAndSettle();
    }
    expect(find.byKey(const Key('account.messages')), findsNothing);
    await openMenuEntry(tester, 'account.walletMenu');
    expect(find.text('Pending settlement'), findsOneWidget);
    await tester.tap(find.byKey(const Key('page.back')));
    await tester.pumpAndSettle();

    for (final tab in ['Bookings', 'Messages', 'Earnings']) {
      await tester.tap(find.byKey(Key('nav.$tab')));
      await tester.pumpAndSettle();
      expect(find.text('On its way'), findsOneWidget);
    }
  });
}
