import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:legalmate/app.dart';
import 'package:legalmate/models/chat.dart';
import 'package:legalmate/router/app_router.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/state/assistant_state.dart';
import 'package:legalmate/state/auth_state.dart';
import 'package:legalmate/state/lawyer_state.dart';

// The client's read-only screens on the emulator, against the real local
// backend, AI service and the demo data (`npm run seed:demo`):
//
//   flutter drive --driver=test_driver/integration_test.dart \
//     --target=integration_test/client_browse_test.dart
//
// The assistant test asks the real AI (Gemini): it takes a while.
const client = 'client01@demo.legalmate.vn';
const demoPassword = 'Demo@123';

void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  late ProviderContainer container;

  // Reset by each test: the conversion doesn't outlive it.
  var surfaceConverted = false;
  setUp(() => surfaceConverted = false);

  Future<void> screenshot(WidgetTester tester, String name) async {
    if (Platform.isAndroid && !surfaceConverted) {
      await binding.convertFlutterSurfaceToImage();
      await tester.pump();
      surfaceConverted = true;
    }
    await binding.takeScreenshot(name);
  }

  Future<void> settle(WidgetTester tester) async {
    for (var i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 250));
    }
  }

  Future<void> pumpUntil(
    WidgetTester tester,
    bool Function() done, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    final deadline = DateTime.now().add(timeout);
    while (!done() && DateTime.now().isBefore(deadline)) {
      await tester.pump(const Duration(milliseconds: 250));
    }
    await settle(tester);
  }

  Future<void> startApp(WidgetTester tester, {bool signedIn = false}) async {
    container = ProviderContainer();
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: const LegalMateApp(),
      ),
    );
    await pumpUntil(
      tester,
      () => container.read(authControllerProvider) is! AuthRestoring,
    );
    final auth = container.read(authControllerProvider);
    if (auth is SignedIn && !signedIn) {
      await container.read(authControllerProvider.notifier).logout();
    } else if (auth is! SignedIn && signedIn) {
      await container
          .read(authControllerProvider.notifier)
          .login(client, demoPassword);
    }
    container.read(routerProvider).go(Routes.home);
    await pumpUntil(
      tester,
      () => container.read(topLawyersProvider(null)).hasValue,
    );
  }

  testWidgets('home, search with filters, and a lawyer profile', (
    tester,
  ) async {
    await startApp(tester);
    expect(find.byKey(const Key('home.instant')), findsOneWidget);
    expect(find.textContaining('Lawyer '), findsWidgets);
    await screenshot(tester, '10-home');

    await tester.tap(find.byKey(const Key('home.book')));
    await pumpUntil(
      tester,
      () => container.read(lawyerSearchProvider).items.isNotEmpty,
    );
    await screenshot(tester, '11-lawyer-search');

    await tester.tap(find.byKey(const Key('lawyers.filters')));
    await pumpUntil(
      tester,
      () => container.read(practiceAreasProvider).hasValue,
    );
    // Past the region chips, further down the sheet.
    await tester.dragUntilVisible(
      find.text('4.5 stars and up'),
      find.byKey(const Key('filters.list')),
      const Offset(0, -200),
    );
    await settle(tester);
    await tester.tap(find.text('4.5 stars and up'));
    await settle(tester);
    await screenshot(tester, '12-lawyer-filters');
    await tester.tap(find.byKey(const Key('filters.apply')));
    await pumpUntil(
      tester,
      () => !container.read(lawyerSearchProvider).loading,
    );
    final results = container.read(lawyerSearchProvider);
    expect(results.items, isNotEmpty);
    expect(results.items.every((l) => l.avgRating >= 4.5), isTrue);

    final slug = results.items.first.slug;
    await tester.tap(find.byKey(Key('lawyer.$slug')));
    await pumpUntil(
      tester,
      () => container.read(lawyerProfileProvider(slug)).hasValue,
    );
    expect(find.byKey(const Key('profile.book')), findsOneWidget);
    await screenshot(tester, '13-lawyer-profile');
    await tester.drag(find.byType(ListView).first, const Offset(0, -1600));
    await settle(tester);
    await screenshot(tester, '14-lawyer-profile-services');
  });

  testWidgets('the assistant answers a question for real', (tester) async {
    await startApp(tester, signedIn: true);
    await tester.tap(find.byKey(const Key('nav.AI')));
    await settle(tester);
    await screenshot(tester, '15-assistant-welcome');

    await tester.enterText(
      find.byKey(const Key('assistant.input')),
      'Tôi muốn tìm luật sư về đất đai ở TP. Hồ Chí Minh',
    );
    await tester.pump();
    await tester.tap(find.byKey(const Key('assistant.send')));
    await pumpUntil(
      tester,
      () => !container.read(assistantProvider).sending,
      timeout: const Duration(minutes: 2),
    );

    final answer = container.read(assistantProvider).messages.last;
    expect(answer.role, ChatRole.assistant);
    expect(answer.content, isNotEmpty);
    expect(answer.status, isNot(AnswerStatus.error));
    await screenshot(tester, '16-assistant-answer');
  });
}
