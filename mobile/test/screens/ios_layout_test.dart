import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';

// The main layouts render and navigate with the iOS look and gestures
// (mobile-app.md §6): this machine can't build for iOS, so this is the
// check every PR runs.
void main() {
  late FakeBackend backend;

  setUp(() {
    backend = FakeBackend();
    stubCatalog(backend, lawyers: [lawyerJson()]);
    backend.on(
      'GET /lawyers/lawyer-a',
      (_) => FakeResponse.ok({
        ...lawyerJson(),
        'isAcceptingRequests': true,
        'experiences': const [],
        'services': const [],
        'ratingBreakdown': const {},
      }),
    );
    backend.on('GET /lawyers/lawyer-a/reviews', (_) => pagedResponse(const []));
  });

  testWidgets('home, lawyer search, profile and back on iOS', (tester) async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    // An iPhone 15 screen with its notch and home indicator.
    tester.view
      ..physicalSize = const Size(1179, 2556)
      ..devicePixelRatio = 3
      ..padding = const FakeViewPadding(top: 177, bottom: 102);
    addTearDown(tester.view.reset);

    try {
      await pumpTestApp(tester, backend, MemorySessionStore(), height: 852);
      expect(find.byKey(const Key('nav.Home')), findsOneWidget);

      await tester.tap(find.byKey(const Key('nav.Lawyers')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('lawyer.lawyer-a')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('profile.book')), findsOneWidget);

      await tester.tap(find.byKey(const Key('page.back')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('lawyers.search')), findsOneWidget);

      await tester.tap(find.byKey(const Key('nav.Account')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('prompt.signIn')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('login.submit')), findsOneWidget);
    } finally {
      debugDefaultTargetPlatformOverride = null;
    }
  });
}
