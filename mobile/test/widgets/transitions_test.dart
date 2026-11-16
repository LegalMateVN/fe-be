import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/screens/lawyer/lawyer_consultation_detail_screen.dart';

import '../support/app_harness.dart';
import '../support/fakes_lawyer_area.dart';

// A page opened in the app slides in (Android too, like iOS): go_router
// alone fell back to NoTransitionPage, see router/slide_route.dart. Tabs
// are covered by sliding_branches_test.dart.
void main() {
  setUp(resetTestPreferences);

  FakeBackend lawyerBackend() {
    final backend = FakeBackend()
      ..on(
        'GET /notifications/unread-count',
        (_) => FakeResponse.ok({'count': 0}),
      )
      ..on(
        'GET /wallets/me',
        (_) => FakeResponse.ok({'balance': 0, 'pendingBalance': 0}),
      )
      ..on('GET /lawyers/me', (_) => FakeResponse.ok(myLawyerJson()))
      ..on(
        'GET /lawyer/earnings/summary',
        (_) => FakeResponse.ok(earningsSummaryJson()),
      )
      ..on('GET /lawyer/earnings', (_) => pagedResponse(const []));
    LawyerConsultationsStub(backend);
    return backend;
  }

  testWidgets('a page opened in the app slides in on Android', (tester) async {
    final backend = lawyerBackend()
      ..on(
        'GET /lawyer/earnings',
        (_) => pagedResponse([earningsRowJson(slug: 'c-1')]),
      )
      ..on(
        'GET /lawyer/consultations/c-1',
        (_) => FakeResponse.ok(
          lawyerConsultationDetailJson(
            lawyerConsultationJson(status: 'completed'),
          ),
        ),
      );
    final store = MemorySessionStore();
    signedInAs(backend, store, userJson(role: 'lawyer'));
    await pumpTestApp(tester, backend, store, height: 2000);
    await tester.tap(find.byKey(const Key('nav.Earnings')));
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('earnings.row.c-1')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    // Not go_router's NoTransitionPage (it misses the SDK's MaterialApp).
    final route = ModalRoute.of(
      tester.element(find.byType(LawyerConsultationDetailScreen)),
    )!;
    expect(route.settings, isA<MaterialPage<void>>());
    expect(find.byType(CupertinoPageTransition), findsWidgets);
    expect(route.animation!.value, inExclusiveRange(0, 1));
    await tester.pumpAndSettle();
    expect(route.animation!.value, 1);
  }, variant: TargetPlatformVariant.only(TargetPlatform.android));
}
