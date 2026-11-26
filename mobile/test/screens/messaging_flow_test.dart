import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/state/composer_state.dart';

import '../support/app_harness.dart';
import '../support/fakes_messaging.dart';

// Messages (step 6) on a fake backend: the inbox with its unread badges,
// a room with text and files, the closed composer, the details sheet.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late FakeMessagePicker picker;
  const path = '/conversations/$conversationSlug';

  setUp(() async {
    await resetTestPreferences();
    picker = FakeMessagePicker(documents: [pickedFile('hop-dong.pdf')]);
    backend = FakeBackend()
      ..on(
        'GET /notifications/unread-count',
        (_) => FakeResponse.ok({'count': 0}),
      )
      ..on(
        'GET /wallets/me',
        (_) => FakeResponse.ok({'balance': 0, 'pendingBalance': 0}),
      );
    stubThreads(
      backend,
      () => [
        threadJson(unread: 2),
        threadJson(
          slug: 'other',
          name: 'Lê Văn C',
          last: 'Cảm ơn luật sư',
          mine: true,
        ),
      ],
    );
    stubCatalog(backend);
    stubRoom(
      backend,
      messages: [
        messageJson(
          'm2',
          content: 'Xem mẫu ở https://legalmate.vn/mau',
          createdAt: '2026-11-10T08:32:00.000Z',
        ),
        messageJson('m1', content: 'Chào luật sư', mine: true),
      ],
    );
    backend.on(
      'GET /conversations/unread-count',
      (_) => FakeResponse.ok({'count': 2}),
    );
    store = MemorySessionStore();
  });

  Future<void> start(WidgetTester tester, {String role = 'user'}) async {
    signedInAs(backend, store, userJson(role: role));
    await pumpTestApp(
      tester,
      backend,
      store,
      height: 1200,
      overrides: [attachmentPickerProvider.overrideWithValue(picker)],
    );
  }

  // The inbox asks the server once typing pauses (300 ms).
  Future<void> waitOutSearch(WidgetTester tester) async {
    await tester.pump(const Duration(milliseconds: 400));
    await tester.pumpAndSettle();
  }

  Future<void> openRoom(WidgetTester tester) async {
    await tester.tap(find.byKey(const Key('home.messages')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('inbox.thread.$conversationSlug')));
    await tester.pumpAndSettle();
  }

  testWidgets('the client opens the inbox from home and finds a person', (
    tester,
  ) async {
    await start(tester);
    // The badge on the home header counts unread messages.
    expect(
      find.descendant(
        of: find.byKey(const Key('home.messages')),
        matching: find.text('2'),
      ),
      findsOneWidget,
    );
    await tester.tap(find.byKey(const Key('home.messages')));
    await tester.pumpAndSettle();
    expect(find.text('Luật sư Trần B'), findsOneWidget);
    expect(find.text('Chào anh'), findsOneWidget);
    expect(find.text('You: Cảm ơn luật sư'), findsOneWidget);
    expect(
      find.byKey(const Key('inbox.unread.$conversationSlug')),
      findsOneWidget,
    );
    expect(find.byKey(const Key('inbox.unread.other')), findsNothing);

    // The search goes to the server, which ignores accents.
    await tester.enterText(find.byKey(const Key('inbox.search')), 'tran');
    await waitOutSearch(tester);
    expect(find.text('Luật sư Trần B'), findsOneWidget);
    expect(find.text('Lê Văn C'), findsNothing);
    expect(
      backend
          .requestsTo('GET /conversations/threads')
          .last
          .queryParameters['q'],
      'tran',
    );
    await tester.enterText(find.byKey(const Key('inbox.search')), 'xyz');
    await waitOutSearch(tester);
    expect(find.text('No conversations found.'), findsOneWidget);
  });

  testWidgets('the inbox loads the next page as it scrolls', (tester) async {
    stubThreads(
      backend,
      () => [
        for (var i = 0; i < 25; i++)
          threadJson(slug: 'thread-$i', name: 'Khách số $i', last: 'Tin $i'),
      ],
    );
    await start(tester);
    await tester.tap(find.byKey(const Key('home.messages')));
    await tester.pumpAndSettle();
    expect(find.text('Khách số 0'), findsOneWidget);
    // One page so far: the first request had no cursor.
    final first = backend.requestsTo('GET /conversations/threads');
    expect(first.first.queryParameters['cursor'], isNull);
    expect(first.first.queryParameters['limit'], 20);

    await tester.scrollUntilVisible(
      find.text('Khách số 24'),
      300,
      scrollable: find.descendant(
        of: find.byKey(const Key('inbox.list')),
        matching: find.byType(Scrollable),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Khách số 24'), findsOneWidget);
    expect(
      backend
          .requestsTo('GET /conversations/threads')
          .map((request) => request.queryParameters['cursor']),
      contains('20'),
    );
    // Nothing more to load: the spinner at the end is gone.
    expect(find.byKey(const Key('inbox.loadingMore')), findsNothing);
  });

  // A next page that fails (a flaky network, a 500) is tried once, then
  // waits for the reader to scroll again. It used to retry on every frame
  // the list sat at its end: ~20 requests a second, found on a phone.
  testWidgets('a next page that fails is not retried until the list scrolls', (
    tester,
  ) async {
    final threads = [
      for (var i = 0; i < 25; i++)
        threadJson(slug: 'thread-$i', name: 'Khách số $i', last: 'Tin $i'),
    ];
    stubThreads(backend, () => threads);
    final firstPage = backend.handlers['GET /conversations/threads']!;
    backend.on(
      'GET /conversations/threads',
      (request) => request.queryParameters['cursor'] == null
          ? firstPage(request)
          : FakeResponse.error(500, 'Lỗi máy chủ'),
    );
    int nextPageRequests() => backend
        .requestsTo('GET /conversations/threads')
        .where((request) => request.queryParameters['cursor'] != null)
        .length;

    await start(tester);
    await tester.tap(find.byKey(const Key('home.messages')));
    await tester.pumpAndSettle();
    await tester.drag(
      find.byKey(const Key('inbox.list')),
      const Offset(0, -4000),
    );
    // The reader stops at the end and waits; frames keep coming.
    for (var i = 0; i < 30; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    expect(nextPageRequests(), 1);

    // Moving within the end doesn't retry either...
    await tester.drag(
      find.byKey(const Key('inbox.list')),
      const Offset(0, -200),
    );
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    expect(nextPageRequests(), 1);

    // ...scrolling back up and down to the end again is what tries again.
    await tester.drag(
      find.byKey(const Key('inbox.list')),
      const Offset(0, 800),
    );
    await tester.pump(const Duration(milliseconds: 500));
    await tester.drag(
      find.byKey(const Key('inbox.list')),
      const Offset(0, -4000),
    );
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    expect(nextPageRequests(), 2);
    final afterScroll = nextPageRequests();
    for (var i = 0; i < 30; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    expect(nextPageRequests(), afterScroll);
  });

  testWidgets('a room shows the thread and sends a text', (tester) async {
    backend.on(
      'POST $path/messages',
      (request) => FakeResponse.ok(
        messageJson(
          'm3',
          content: (request.data as Map)['content'] as String,
          mine: true,
          createdAt: '2026-11-10T08:35:00.000Z',
        ),
      ),
    );
    await start(tester);
    await openRoom(tester);

    expect(find.byKey(const Key('chat.partyName')), findsOneWidget);
    expect(find.text('Tư vấn hợp đồng'), findsOneWidget);
    expect(find.text('Chào luật sư'), findsOneWidget);
    expect(
      find.textContaining('legalmate.vn/mau', findRichText: true),
      findsOneWidget,
    );
    expect(backend.requestsTo('POST $path/open'), isNotEmpty);

    await tester.enterText(
      find.byKey(const Key('chat.input')),
      'Tôi gửi hợp đồng',
    );
    await tester.pump();
    await tester.tap(find.byKey(const Key('chat.send')));
    await tester.pumpAndSettle();
    expect(find.text('Tôi gửi hợp đồng'), findsOneWidget);
    expect(
      tester
          .widget<TextField>(find.byKey(const Key('chat.input')))
          .controller!
          .text,
      isEmpty,
    );
  });

  testWidgets('a room sends a PDF with a caption', (tester) async {
    backend.on(
      'POST $path/messages/file',
      (_) => FakeResponse.ok(
        messageJson(
          'm3',
          content: 'Bản hợp đồng',
          mine: true,
          type: 'file',
          attachments: [attachmentJson()],
          createdAt: '2026-11-10T08:35:00.000Z',
        ),
      ),
    );
    await start(tester);
    await openRoom(tester);

    await tester.tap(find.byKey(const Key('chat.attach')));
    await tester.pumpAndSettle();
    expect(find.text('PDF, up to 10 MB'), findsOneWidget);
    await tester.tap(find.byKey(const Key('attach.documents')));
    await tester.pumpAndSettle();
    expect(picker.askedExtensions, ['pdf']);
    expect(find.byKey(const Key('chat.draft.hop-dong.pdf')), findsOneWidget);

    await tester.enterText(find.byKey(const Key('chat.input')), 'Bản hợp đồng');
    await tester.pump();
    await tester.tap(find.byKey(const Key('chat.send')));
    await tester.pumpAndSettle();
    expect(backend.requestsTo('POST $path/messages/file'), hasLength(1));
    expect(find.byKey(const Key('chat.draft.hop-dong.pdf')), findsNothing);
    expect(find.byKey(const Key('message.file.hop-dong.pdf')), findsOneWidget);
    expect(find.text('Bản hợp đồng'), findsOneWidget);
  });

  testWidgets('outside a consultation the composer says why', (tester) async {
    stubRoom(
      backend,
      room: roomJson(
        canSend: false,
        blockedReason: 'no_active_consultation',
        consultation: false,
      ),
    );
    await start(tester);
    await openRoom(tester);
    expect(find.byKey(const Key('chat.input')), findsNothing);
    expect(
      find.text(
        'You can only send messages while the consultation is in progress. '
        'The room opens 15 minutes before the start.',
      ),
      findsOneWidget,
    );
    expect(find.text('No consultation in progress'), findsOneWidget);
  });

  // §4, "Kết thúc": the room closed with the outcome still to come.
  Map<String, dynamic> closedRoom() => roomJson(
    canSend: false,
    blockedReason: 'consultation_ended',
    consultation: false,
    endedConsultation: {'slug': 'consult-1', 'serviceName': 'Tư vấn hợp đồng'},
  );

  testWidgets('a closed room tells the client the outcome is coming', (
    tester,
  ) async {
    stubRoom(backend, room: closedRoom());
    await start(tester);
    await openRoom(tester);
    expect(find.byKey(const Key('chat.input')), findsNothing);
    expect(
      find.text(
        'The consultation is over and its room has closed. '
        'The lawyer will send you the outcome.',
      ),
      findsOneWidget,
    );
    expect(find.byKey(const Key('chat.sendOutcome')), findsNothing);
  });

  testWidgets('a closed room sends the lawyer to the outcome', (tester) async {
    stubRoom(backend, room: closedRoom());
    await start(tester, role: 'lawyer');
    await tester.tap(find.byKey(const Key('nav.Messages')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('inbox.thread.$conversationSlug')));
    await tester.pumpAndSettle();
    expect(
      find.text(
        'The consultation is over and its room has closed. '
        'Send the outcome to complete it.',
      ),
      findsOneWidget,
    );
    expect(find.byKey(const Key('chat.sendOutcome')), findsOneWidget);
    expect(find.text('Send the outcome'), findsOneWidget);
  });

  testWidgets('past the end the room counts down to closing', (tester) async {
    final endAt = DateTime.now().subtract(const Duration(minutes: 1));
    stubRoom(
      backend,
      room: roomJson(
        endAt: endAt,
        closesAt: endAt.add(const Duration(minutes: 5)),
      ),
    );
    await start(tester);
    await openRoom(tester);
    expect(find.byKey(const Key('chat.roomClosing')), findsOneWidget);
    // Still open meanwhile.
    expect(find.byKey(const Key('chat.input')), findsOneWidget);
  });

  testWidgets('the details sheet lists the files and links', (tester) async {
    backend.on(
      'GET $path/messages',
      (_) => messagePage([
        messageJson(
          'm2',
          content: 'Mẫu: https://legalmate.vn/mau',
          attachments: [attachmentJson()],
        ),
      ]),
    );
    await start(tester);
    await openRoom(tester);
    await tester.tap(find.byKey(const Key('chat.detailsButton')));
    await tester.pumpAndSettle();
    expect(find.text('Files (1)'), findsOneWidget);
    expect(
      find.byKey(const Key('chat.details.file.hop-dong.pdf')),
      findsOneWidget,
    );
    expect(find.text('Links (1)'), findsOneWidget);
    expect(find.text('https://legalmate.vn/mau'), findsOneWidget);
    expect(find.byKey(const Key('chat.openConsultation')), findsOneWidget);
  });

  testWidgets('the lawyer sees unread messages on the messages tab', (
    tester,
  ) async {
    await start(tester, role: 'lawyer');
    expect(
      find.descendant(
        of: find.byKey(const Key('nav.Messages')),
        matching: find.text('2'),
      ),
      findsOneWidget,
    );
    await tester.tap(find.byKey(const Key('nav.Messages')));
    await tester.pumpAndSettle();
    expect(find.text('Luật sư Trần B'), findsOneWidget);
  });
}
