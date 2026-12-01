import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:legalmate/models/chat.dart';
import 'package:legalmate/router/app_router.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/state/assistant_state.dart';

import 'harness.dart';

// The assistant's files on a device against the real backend, as
// demoClient: a source document (DOCX/TXT turned into a PDF by the
// backend's LibreOffice), the answer as a Word file, and a sent DOCX
// attachment — all downloaded through the API and handed to the phone.
// Quick Look and the share sheet are native screens a Flutter screenshot
// does not see: each step prints when it opens them, for screenshots
// taken from outside (`xcrun simctl io booted screenshot`).
//
// Needs: document 1 in the corpus, and a conversation of demoClient whose
// last message is an AI answer, with a DOCX attachment on a question.
//
//   flutter drive --driver=test_driver/integration_test.dart \
//     --target=integration_test/assistant_files_test.dart
void main() {
  final harness = Harness(
    IntegrationTestWidgetsFlutterBinding.ensureInitialized(),
  );
  setUp(harness.resetPerTest);

  void step(String name) =>
      debugPrint('STEP $name ${DateTime.now().toIso8601String()}');

  // Time for a native screen to show and be photographed. Real time, not
  // pumped frames: while Quick Look or the share sheet covers the app, iOS
  // stops drawing the Flutter view, and a pump would wait for ever.
  Future<void> hold(WidgetTester tester, int seconds) =>
      tester.runAsync(() => Future<void>.delayed(Duration(seconds: seconds)));

  // One native screen per run: Quick Look stays up over the app, and iOS
  // will not show the share sheet over it, so each run starts the app
  // afresh for one step (FILES_STEP: document, view, share, attachment).
  const only = String.fromEnvironment('FILES_STEP', defaultValue: 'document');
  // That conversation's id when the title is not unique (FILES_SESSION).
  const sessionId = int.fromEnvironment('FILES_SESSION');

  // A conversation of demoClient with an AI answer and a DOCX attachment.
  Future<String> openConversation(WidgetTester tester) async {
    final container = harness.container;
    container.read(routerProvider).go(Routes.assistant);
    await harness.pumpUntil(
      tester,
      () => container.read(assistantProvider).sessions.isNotEmpty,
    );
    final withFile = container
        .read(assistantProvider)
        .sessions
        .firstWhere(
          (session) => sessionId == 0
              ? session.title == 'Chia đất khi ly hôn'
              : session.id == sessionId,
        );
    await container.read(assistantProvider.notifier).openSession(withFile);
    await harness.settle(tester);
    return container
        .read(assistantProvider)
        .messages
        .lastWhere((message) => message.role == ChatRole.assistant)
        .id;
  }

  testWidgets('a source document, as the PDF the backend made', (tester) async {
    await harness.start(tester, email: demoClient);
    step('document-open');
    await harness.push(
      tester,
      Routes.document(1, page: 1, title: 'Bộ luật Hình sự'),
    );
    await harness.pumpUntil(
      tester,
      () => harness.shows(const Key('document.pdf')),
      timeout: const Duration(seconds: 120),
    );
    expect(harness.shows(const Key('document.pdf')), isTrue);
    step('document-shown');
    await hold(tester, 8);
  }, skip: only != 'document');

  // Shown in the app as the PDF the backend made of the Word file: no app
  // that opens .docx is needed (many Android phones have none).
  testWidgets('the answer as a Word file, viewed in the app', (tester) async {
    await harness.start(tester, email: demoClient);
    final answerId = await openConversation(tester);
    await harness.screenshot(tester, '50-assistant-answer');
    await tester.tap(find.byKey(Key('answer.more.$answerId')));
    await harness.settle(tester);
    step('export-view');
    await tester.tap(find.byKey(const Key('answer.exportView')));
    await harness.pumpUntil(
      tester,
      () =>
          harness.shows(const Key('answer.pdf')) ||
          harness.shows(const Key('answer.pdfFailed')),
      timeout: const Duration(seconds: 120),
    );
    expect(harness.shows(const Key('answer.pdf')), isTrue);
    step('export-view-shown');
    await hold(tester, 8);
  }, skip: only != 'view');

  testWidgets('the Word file in the share sheet', (tester) async {
    await harness.start(tester, email: demoClient);
    final answerId = await openConversation(tester);
    await tester.tap(find.byKey(Key('answer.more.$answerId')));
    await harness.settle(tester);
    step('export-share');
    await tester.tap(find.byKey(const Key('answer.exportDownload')));
    await hold(tester, 12);
    step('export-share-shown');
    expect(find.byType(SnackBar), findsNothing);
  }, skip: only != 'share');

  testWidgets('a sent DOCX, as the PDF the backend made of it', (tester) async {
    await harness.start(tester, email: demoClient);
    await openConversation(tester);
    final docx = find.byKey(const Key('sent.tra-loi.docx'));
    await tester.scrollUntilVisible(
      docx,
      300,
      scrollable: find.byType(Scrollable).first,
    );
    step('attachment-open');
    await tester.tap(docx);
    await hold(tester, 12);
    step('attachment-shown');
    expect(find.byType(SnackBar), findsNothing);
  }, skip: only != 'attachment');
}
