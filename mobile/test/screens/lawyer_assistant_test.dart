import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/app_harness.dart';
import '../support/fakes_lawyer_area.dart';

// The lawyer's AI assistant (staff-ai-assistant.md step L3): the draggable
// AI bubble over the lawyer tabs and the overview shortcut, the full-screen
// page, its questions about the lawyer's own data, the "see details" cards
// opening the app's screens, and no lawyer suggestions for a lawyer. The
// test device speaks English.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late List<Map<String, dynamic>> streamed;

  setUp(() async {
    await resetTestPreferences();
    streamed = [];
    backend = FakeBackend()
      ..on(
        'GET /notifications/unread-count',
        (_) => FakeResponse.ok({'count': 0}),
      )
      ..on(
        'GET /wallets/me',
        (_) => FakeResponse.ok({'balance': 1250000, 'pendingBalance': 0}),
      )
      ..on('GET /lawyers/me', (_) => FakeResponse.ok(myLawyerJson()))
      ..on(
        'GET /lawyer/earnings/summary',
        (_) => FakeResponse.ok(earningsSummaryJson()),
      )
      ..on('GET /lawyer/earnings', (_) => pagedResponse(const []))
      ..on(
        'GET /chats/sessions',
        (_) => FakeResponse.ok({
          'pinned': [],
          'recent': [
            {'id': 4, 'slug': 's4', 'title': 'Thu nhập tháng 10'},
          ],
          'nextCursor': null,
        }),
      )
      ..on('GET /legal-topics', (_) => FakeResponse.ok(const []))
      ..on('GET /thinking-levels', (_) => FakeResponse.ok(const []))
      ..on(
        'POST /chats/sessions',
        (_) => FakeResponse.ok({'id': 9, 'slug': 's9', 'title': ''}),
      )
      ..on(
        'GET /lawyer/consultations/c-1',
        (_) => FakeResponse.ok(
          lawyerConsultationDetailJson(lawyerConsultationJson(slug: 'c-1')),
        ),
      );
    LawyerConsultationsStub(backend);
    stubCatalog(backend);
    store = MemorySessionStore();
    signedInAs(backend, store, userJson(name: 'Le Hoang Nam', role: 'lawyer'));
  });

  // The next answer the AI gives: `saved` is its message_saved event.
  void answerWith(String text, Map<String, dynamic> saved) =>
      backend.on('POST /chats/sessions/9/messages/stream', (request) {
        streamed.add(request.data as Map<String, dynamic>);
        return FakeResponse.sse([
          {'type': 'citations', 'citations': []},
          {'type': 'chunk', 'text': text},
          {
            'type': 'message_saved',
            'messageId': 'm${streamed.length}',
            'language': 'English',
            ...saved,
          },
        ]);
      });

  Future<void> openAssistant(WidgetTester tester) async {
    await pumpTestApp(tester, backend, store, height: 1400);
    await tester.tap(find.byKey(const Key('lawyer.assistantBubble')));
    await tester.pumpAndSettle();
  }

  // One line of the question box is as tall as the send button and sits
  // level with the buttons beside it (it stuck up above them on Android).
  testWidgets('the question box lines up with its buttons', (tester) async {
    await openAssistant(tester);
    final box = tester.getRect(find.byKey(const Key('assistant.inputBox')));
    final send = tester.getRect(find.byKey(const Key('assistant.send')));
    final attach = tester.getRect(find.byKey(const Key('assistant.attach')));
    expect(box.height, send.height);
    expect(box.bottom, send.bottom);
    expect(attach.center.dy, closeTo(box.center.dy, 0.5));
  });

  testWidgets('the AI button opens the assistant on every lawyer tab', (
    tester,
  ) async {
    await pumpTestApp(tester, backend, store, height: 1400);
    for (final tab in ['Overview', 'Earnings']) {
      await tester.tap(find.text(tab).last);
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('lawyer.assistantBubble')), findsOneWidget);
    }

    await tester.tap(find.byKey(const Key('lawyer.assistantBubble')));
    await tester.pumpAndSettle();

    // Tammi's opening: the mark, the name, a greeting, their own questions.
    expect(find.text('LegalMateVN AI'), findsOneWidget);
    expect(find.text('AI assistant for lawyers'), findsOneWidget);
    expect(find.text('Hi Le Hoang Nam 👋'), findsOneWidget);
    expect(find.text('Is anything waiting for me?'), findsOneWidget);
    // Full screen: no tab bar, no second AI button.
    expect(find.byKey(const Key('lawyer.assistantBubble')), findsNothing);

    // Past conversations, the same as on the web.
    await tester.tap(find.byKey(const Key('assistant.history')));
    await tester.pumpAndSettle();
    expect(find.text('Thu nhập tháng 10'), findsOneWidget);
    Navigator.of(tester.element(find.text('Thu nhập tháng 10'))).pop();
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('lawyerAssistant.back')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('lawyer.assistantBubble')), findsOneWidget);
  });

  testWidgets('the AI bubble drags anywhere, clings to a side, stays put', (
    tester,
  ) async {
    await pumpTestApp(tester, backend, store);
    final bubble = find.byKey(const Key('lawyer.assistantBubble'));
    final screen = tester.getSize(find.byType(MaterialApp));
    final start = tester.getCenter(bubble);
    // Bottom right, just above the tab bar, at first.
    expect(start.dx, greaterThan(screen.width / 2));

    // Let go a little left of the middle, higher up: it glides to the left.
    await tester.drag(
      bubble,
      Offset(screen.width / 2 - start.dx - 30, -300),
      warnIfMissed: false,
    );
    await tester.pumpAndSettle();
    final moved = tester.getCenter(bubble);
    expect(moved.dx, lessThan(screen.width / 4));
    expect(moved.dy, closeTo(start.dy - 300, 1));

    // Dragged far past the top: it stops under the status bar.
    await tester.drag(bubble, const Offset(0, -2000), warnIfMissed: false);
    await tester.pumpAndSettle();
    expect(tester.getTopLeft(bubble).dy, greaterThanOrEqualTo(0));
    final top = tester.getCenter(bubble);

    // Still a button, and back from the assistant it is where it was left.
    await tester.tap(bubble);
    await tester.pumpAndSettle();
    expect(find.text('AI assistant for lawyers'), findsOneWidget);
    await tester.tap(find.byKey(const Key('lawyerAssistant.back')));
    await tester.pumpAndSettle();
    expect(tester.getCenter(bubble), top);

    // And the next time the app opens.
    await tester.pumpWidget(const SizedBox());
    await pumpTestApp(tester, backend, store);
    expect(tester.getCenter(bubble), top);
  });

  testWidgets('the overview has a shortcut to the assistant', (tester) async {
    await pumpTestApp(tester, backend, store, height: 1400);
    await tester.tap(find.byKey(const Key('lawyerHome.assistant')));
    await tester.pumpAndSettle();
    expect(find.text('AI assistant for lawyers'), findsOneWidget);
  });

  testWidgets('a data answer links to the screens the numbers came from', (
    tester,
  ) async {
    answerWith('This month you earned ₫1,800,000.', {
      'status': 'staff_data',
      'links': [
        {'label': 'Earnings', 'href': '/lawyer/earnings'},
        {'label': 'Latest with An', 'href': '/lawyer/consultations/c-1'},
        // A page the app doesn't have is left out.
        {'label': 'Somewhere', 'href': '/lawyer/unknown'},
      ],
    });
    await openAssistant(tester);

    await tester.tap(find.byKey(const Key('lawyerAssistant.suggestion.1')));
    await tester.pumpAndSettle();

    expect(
      streamed.single['content'],
      'How do this month\'s earnings compare with last month?',
    );
    expect(find.text('This month you earned ₫1,800,000.'), findsOneWidget);
    expect(find.text('See details'), findsOneWidget);
    expect(find.text('Somewhere'), findsNothing);
    // Right under the answer, before its actions, as on the web.
    expect(
      tester.getTopLeft(find.byKey(const Key('answer.links'))).dy,
      lessThan(tester.getTopLeft(find.byKey(const Key('answer.copy.m1'))).dy),
    );

    // A page goes over the assistant, back returns to the answer.
    await tester.tap(
      find.byKey(const Key('answer.link./lawyer/consultations/c-1')),
    );
    await tester.pumpAndSettle();
    expect(find.text('Tran Thi B'), findsWidgets);
    await tester.pageBack();
    await tester.pumpAndSettle();
    expect(find.text('This month you earned ₫1,800,000.'), findsOneWidget);

    // A tab replaces it.
    await tester.tap(find.byKey(const Key('answer.link./lawyer/earnings')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('earnings.tab.all')), findsOneWidget);
    expect(find.byKey(const Key('lawyer.assistantBubble')), findsOneWidget);
  });

  testWidgets('a wide table scrolls sideways instead of squeezing', (
    tester,
  ) async {
    answerWith(
      '| Gói | Đặt | Hoàn thành | Đã huỷ | Từ chối | Hết hạn | Thu nhập |\n'
      '|---|---|---|---|---|---|---|\n'
      '| Hỏi nhanh về sổ đỏ, đất đai | 22 | 5 | 7 | 7 | 3 | 1.008.000đ |',
      {'status': 'staff_data'},
    );
    await openAssistant(tester);
    await tester.tap(find.byKey(const Key('lawyerAssistant.suggestion.0')));
    await tester.pumpAndSettle();

    final table = find.byType(Table);
    expect(table, findsOneWidget);
    expect(
      find.ancestor(
        of: table,
        matching: find.byWidgetPredicate(
          (w) =>
              w is SingleChildScrollView &&
              w.scrollDirection == Axis.horizontal,
        ),
      ),
      findsOneWidget,
    );
    // Each header on one line: the cell is as wide as its words.
    final head = find.text('Hoàn thành');
    expect(tester.getSize(head).height, lessThan(30));
    // A long name wraps within its column instead of taking the card.
    final name = find.text('Hỏi nhanh về sổ đỏ, đất đai');
    expect(tester.getSize(name).width, lessThanOrEqualTo(180));
    expect(tester.getSize(name).height, greaterThan(30));
  });

  testWidgets('a lawyer is never pointed to other lawyers', (tester) async {
    stubCatalog(
      backend,
      lawyers: [lawyerJson(slug: 'other', name: 'Ngo Van Phuc')],
    );
    answerWith('Nothing in the documents covers this.', {
      'status': 'no_context',
      'practiceArea': 'dat-dai',
    });
    await openAssistant(tester);

    await tester.enterText(
      find.byKey(const Key('assistant.input')),
      'tách thửa đất',
    );
    await tester.pump();
    await tester.tap(find.byKey(const Key('assistant.send')));
    await tester.pumpAndSettle();

    expect(find.text('Nothing in the documents covers this.'), findsOneWidget);
    expect(find.byKey(const Key('answer.suggestions')), findsNothing);
    expect(find.text('Ngo Van Phuc'), findsNothing);
  });
}
