import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/state/messaging_state.dart';
import 'package:legalmate/state/realtime_state.dart';

import 'harness.dart';

// Step 6 on the emulator against the real backend, as demoClientB
// (mobile-app.md §11.5): the device registers for realtime, the inbox and
// a room load, and where a consultation is in progress a message goes out.
//
//   flutter drive --driver=test_driver/integration_test.dart \
//     --target=integration_test/messaging_test.dart
void main() {
  final harness = Harness(
    IntegrationTestWidgetsFlutterBinding.ensureInitialized(),
  );
  setUp(harness.resetPerTest);

  testWidgets('a client reads the inbox and a room', (tester) async {
    await harness.start(tester, email: demoClientB);
    final container = harness.container;
    // Registered with the backend: its answer replaced the default timer.
    await harness.pumpUntil(
      tester,
      () => container.read(realtimeProvider).syncTick > 0,
    );
    await harness.screenshot(tester, '40-home-messages');

    await tester.tap(find.byKey(const Key('home.messages')));
    await harness.pumpUntil(
      tester,
      () => container.read(inboxProvider).hasValue,
    );
    await harness.screenshot(tester, '41-inbox');
    final threads = container.read(inboxProvider).value!;
    if (threads.isEmpty) {
      markTestSkipped('client02 has no conversation: book one first.');
      return;
    }

    final slug = threads.first.conversationSlug;
    await harness.push(tester, Routes.conversation(slug));
    await harness.pumpUntil(
      tester,
      () => container.read(conversationProvider(slug)).room != null,
    );
    await harness.screenshot(tester, '42-room');
    final room = container.read(conversationProvider(slug)).room!;
    if (room.canSend) {
      final text =
          'Tin nhắn thử từ app ${DateTime.now().millisecondsSinceEpoch}';
      await tester.enterText(find.byKey(const Key('chat.input')), text);
      await tester.pump();
      await tester.tap(find.byKey(const Key('chat.send')));
      await harness.pumpUntil(
        tester,
        () => !container.read(conversationProvider(slug)).sending,
      );
      expect(find.text(text), findsOneWidget);
      await harness.screenshot(tester, '43-room-sent');
    } else {
      expect(find.byKey(const Key('chat.blocked')), findsOneWidget);
    }

    await tester.tap(find.byKey(const Key('chat.detailsButton')));
    await harness.settle(tester);
    await harness.screenshot(tester, '44-room-details');
  });
}
