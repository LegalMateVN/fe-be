import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:legalmate/models/chat.dart';
import 'package:legalmate/state/assistant_state.dart';
import 'package:legalmate/state/lawyer_state.dart';

import 'harness.dart';

// The client's read-only screens on the emulator, against the real local
// backend, AI service and the demo data (`npm run seed:demo`):
//
//   flutter drive --driver=test_driver/integration_test.dart \
//     --target=integration_test/client_browse_test.dart
//
// The assistant test asks the real AI (Gemini): it takes a while.

void main() {
  final harness = Harness(
    IntegrationTestWidgetsFlutterBinding.ensureInitialized(),
  );
  setUp(harness.resetPerTest);

  // On the client home, signed in as the demo client or signed out, with
  // the top lawyers loaded.
  Future<void> startApp(WidgetTester tester, {bool signedIn = false}) async {
    await harness.start(tester, email: signedIn ? demoClient : null);
    await harness.pumpUntil(
      tester,
      () => harness.container.read(topLawyersProvider(null)).hasValue,
    );
  }

  testWidgets('home, search with filters, and a lawyer profile', (
    tester,
  ) async {
    await startApp(tester);
    expect(find.byKey(const Key('home.instant')), findsOneWidget);
    expect(find.textContaining('Lawyer '), findsWidgets);
    await harness.screenshot(tester, '10-home');

    await tester.tap(find.byKey(const Key('home.book')));
    await harness.pumpUntil(
      tester,
      () => harness.container.read(lawyerSearchProvider).items.isNotEmpty,
    );
    await harness.screenshot(tester, '11-lawyer-search');

    await tester.tap(find.byKey(const Key('lawyers.filters')));
    await harness.pumpUntil(
      tester,
      () => harness.container.read(practiceAreasProvider).hasValue,
    );
    // Past the region chips, further down the sheet.
    await tester.dragUntilVisible(
      find.text('4.5 stars and up'),
      find.byKey(const Key('filters.list')),
      const Offset(0, -200),
    );
    await harness.settle(tester);
    await tester.tap(find.text('4.5 stars and up'));
    await harness.settle(tester);
    await harness.screenshot(tester, '12-lawyer-filters');
    await tester.tap(find.byKey(const Key('filters.apply')));
    await harness.pumpUntil(
      tester,
      () => !harness.container.read(lawyerSearchProvider).loading,
    );
    final results = harness.container.read(lawyerSearchProvider);
    expect(results.items, isNotEmpty);
    expect(results.items.every((l) => l.avgRating >= 4.5), isTrue);

    final slug = results.items.first.slug;
    await tester.tap(find.byKey(Key('lawyer.$slug')));
    await harness.pumpUntil(
      tester,
      () => harness.container.read(lawyerProfileProvider(slug)).hasValue,
    );
    expect(find.byKey(const Key('profile.book')), findsOneWidget);
    await harness.screenshot(tester, '13-lawyer-profile');
    await tester.drag(find.byType(ListView).first, const Offset(0, -1600));
    await harness.settle(tester);
    await harness.screenshot(tester, '14-lawyer-profile-services');
  });

  testWidgets('the assistant answers a question for real', (tester) async {
    await startApp(tester, signedIn: true);
    await tester.tap(find.byKey(const Key('nav.AI')));
    await harness.settle(tester);
    await harness.screenshot(tester, '15-assistant-welcome');

    await tester.enterText(
      find.byKey(const Key('assistant.input')),
      'Tôi muốn tìm luật sư về đất đai ở TP. Hồ Chí Minh',
    );
    await tester.pump();
    await tester.tap(find.byKey(const Key('assistant.send')));
    await harness.pumpUntil(
      tester,
      () => !harness.container.read(assistantProvider).sending,
      timeout: const Duration(minutes: 2),
    );

    final answer = harness.container.read(assistantProvider).messages.last;
    expect(answer.role, ChatRole.assistant);
    expect(answer.content, isNotEmpty);
    expect(answer.status, isNot(AnswerStatus.error));
    await harness.screenshot(tester, '16-assistant-answer');
  });
}
