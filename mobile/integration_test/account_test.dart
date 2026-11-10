import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/state/account_state.dart';
import 'package:legalmate/state/thinking_level_state.dart';

import 'harness.dart';

// Step 3 on the emulator against the real backend: the account pages and
// the AI assistant's composer tools. Nothing is changed on the server
// (no password change, no deletion).
//
//   flutter drive --driver=test_driver/integration_test.dart \
//     --target=integration_test/account_test.dart
void main() {
  final harness = Harness(
    IntegrationTestWidgetsFlutterBinding.ensureInitialized(),
  );
  setUp(harness.resetPerTest);

  testWidgets('account pages of a client', (tester) async {
    await harness.start(tester, email: demoClient);
    final container = harness.container;

    await tester.tap(find.byKey(const Key('nav.Account')));
    await harness.pumpUntil(
      tester,
      () => container.read(walletSummaryProvider).hasValue,
    );
    await harness.screenshot(tester, '20-account');

    await harness.push(tester, Routes.profile);
    await harness.pumpUntil(
      tester,
      () => container.read(userProfileProvider).hasValue,
    );
    expect(find.text(demoClient), findsOneWidget);
    await harness.screenshot(tester, '21-profile');
    await tester.pageBack();
    await harness.settle(tester);

    await harness.push(tester, Routes.changePassword);
    await tester.enterText(find.byKey(const Key('password.new')), 'abcD1');
    await harness.settle(tester);
    expect(find.byKey(const Key('rule.uppercase.true')), findsOneWidget);
    expect(find.byKey(const Key('rule.special.false')), findsOneWidget);
    await harness.screenshot(tester, '22-change-password');
    await tester.pageBack();
    await harness.settle(tester);

    await harness.push(tester, Routes.notifications);
    await harness.pumpUntil(
      tester,
      () => !container.read(notificationsProvider).loading,
    );
    await harness.screenshot(tester, '23-notifications');
    await tester.pageBack();
    await harness.settle(tester);

    await harness.push(tester, Routes.deleteAccount);
    await harness.pumpUntil(
      tester,
      () => container.read(deletionGraceDaysProvider).hasValue,
    );
    expect(find.byKey(const Key('delete.reason.other')), findsOneWidget);
    await harness.screenshot(tester, '24-delete-account');
    await tester.pageBack();
    await harness.settle(tester);

    await harness.push(tester, Routes.settings);
    await tester.tap(find.byKey(const Key('segment.ThemeMode.dark')));
    await harness.settle(tester);
    await harness.screenshot(tester, '25-settings-dark');
  });

  testWidgets('the assistant composer of a client', (tester) async {
    await harness.start(tester, email: demoClient);
    final container = harness.container;

    await tester.tap(find.byKey(const Key('nav.AI')));
    await harness.pumpUntil(
      tester,
      () => container.read(thinkingLevelProvider).options.isNotEmpty,
    );
    expect(find.byKey(const Key('assistant.thinkingLevel')), findsOneWidget);
    await tester.enterText(
      find.byKey(const Key('assistant.input')),
      'Thủ tục chia thừa kế nhà đất',
    );
    await harness.settle(tester);
    await harness.screenshot(tester, '26-assistant-composer');

    await tester.tap(find.byKey(const Key('assistant.thinkingLevel')));
    await harness.settle(tester);
    await harness.screenshot(tester, '27-thinking-levels');
    await tester.tapAt(const Offset(20, 100));
    await harness.settle(tester);

    await tester.tap(find.byKey(const Key('assistant.attach')));
    await harness.settle(tester);
    expect(find.byKey(const Key('attach.documents')), findsOneWidget);
    await harness.screenshot(tester, '28-attach-sheet');
    await tester.tapAt(const Offset(20, 100));
    await harness.settle(tester);

    await tester.tap(find.byKey(const Key('assistant.history')));
    await harness.settle(tester);
    await harness.screenshot(tester, '29-conversations');
  });
}
