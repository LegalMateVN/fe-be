import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/config/env.dart';
import 'package:legalmate/models/account.dart';
import 'package:legalmate/models/auth_user.dart';
import 'package:legalmate/models/conversation.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/router/routes/messaging_routes.dart';
import 'package:legalmate/services/conversation_service.dart';
import 'package:legalmate/state/messaging_state.dart';
import 'package:legalmate/state/realtime_state.dart';
import 'package:legalmate/utils/links.dart';
import 'package:legalmate/utils/uuid.dart';

import '../support/app_harness.dart';
import '../support/fakes_messaging.dart';

ConversationMessage _message(String id) =>
    ConversationMessage.fromJson(messageJson(id));

void main() {
  late FakeBackend backend;
  late ProviderContainer container;
  const path = '/conversations/$conversationSlug';

  setUp(() async {
    await resetTestPreferences();
    backend = FakeBackend();
    container = testContainer(backend, MemorySessionStore());
    addTearDown(container.dispose);
  });

  // Keeps the room alive (it is autoDispose) and lets it load.
  Future<ConversationController> openRoom() async {
    container.listen(conversationProvider(conversationSlug), (_, _) {});
    await pumpEventQueue();
    return container.read(conversationProvider(conversationSlug).notifier);
  }

  ConversationState room() =>
      container.read(conversationProvider(conversationSlug));

  group('models', () {
    test('reads a room, a thread and a message', () {
      final room = ChatRoom.fromJson(
        roomJson(canSend: false, blockedReason: 'recipient_deleted'),
      );
      expect(room.canSend, isFalse);
      expect(room.blockedReason, SendBlockedReason.recipientDeleted);
      expect(room.activeConsultation!.serviceName, 'Tư vấn hợp đồng');
      expect(
        SendBlockedReason.parse('something_new'),
        SendBlockedReason.noActiveConsultation,
      );
      expect(SendBlockedReason.parse(null), isNull);

      final thread = ChatThread.fromJson(threadJson(unread: 2, mine: true));
      expect(thread.unreadCount, 2);
      expect(thread.lastMessage!.mine, isTrue);

      final file = ConversationMessage.fromJson(
        messageJson(
          'm1',
          type: 'file',
          content: '2 tệp đính kèm',
          attachments: [attachmentJson(), attachmentJson()],
        ),
      );
      expect(file.type, MessageType.file);
      expect(file.attachments.first.isPdf, isTrue);
      // The generated line of an old file message is not a caption.
      expect(file.caption, '');
      expect(
        ConversationMessage.fromJson(
          messageJson(
            'm2',
            content: 'hop-dong.pdf',
            attachments: [attachmentJson()],
          ),
        ).caption,
        '',
      );
      expect(_message('m3').caption, 'Xin chào');
    });

    test('the realtime session falls back to the backend defaults', () {
      final session = RealtimeSession.fromJson({
        'realtimeEnabled': true,
        'pollIntervalMs': 5000,
      });
      expect(session.realtimeEnabled, isTrue);
      expect(session.pollInterval, const Duration(seconds: 5));
      expect(session.heartbeatInterval, const Duration(seconds: 60));
    });
  });

  group('helpers', () {
    test('finds links in a message', () {
      final pieces = splitLinks('Xem https://a.vn/x và http://b.vn nhé');
      expect(
        [for (final p in pieces) p.isLink],
        [false, true, false, true, false],
      );
      expect(pieces[1].text, 'https://a.vn/x');
      expect(findLinks('không có link'), isEmpty);
      expect(splitLinks(''), isEmpty);
    });

    test('makes version 4 UUIDs', () {
      final id = uuidV4();
      expect(
        RegExp(
          r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
        ).hasMatch(id),
        isTrue,
      );
      expect(uuidV4(), isNot(id));
    });

    test('points a localhost link at the backend the app talks to', () {
      final url = Env.reachable('http://localhost:23000/raw-file?token=t');
      expect(url, '${Env.apiBaseUrl}/raw-file?token=t');
      expect(
        Env.reachable('https://cdn.example/a.png'),
        'https://cdn.example/a.png',
      );
    });

    test('labels files by extension', () {
      expect(messageFileMimeType('A.PDF'), 'application/pdf');
      expect(messageFileMimeType('x.jpeg'), 'image/jpeg');
      expect(messageFileMimeType('x.webp'), 'image/webp');
    });

    test('a sync keeps what was read back and never leaves a hole', () {
      final current = [_message('a'), _message('b'), _message('c')];
      final merged = mergeNewestPage(current, [
        _message('b'),
        _message('c'),
        _message('d'),
      ]);
      expect([for (final m in merged) m.id], ['a', 'b', 'c', 'd']);
      // The message already shown keeps its object (its file links).
      expect(identical(merged[1], current[1]), isTrue);
      // No overlap: start again from the newest page.
      expect(
        [
          for (final m in mergeNewestPage(current, [_message('x')])) m.id,
        ],
        ['x'],
      );
    });

    // A reaction, an unsend or a read mark on a message already shown
    // takes the new state; one far above the newest page arrives through
    // `changed`.
    test('a sync picks up what changed on messages already shown', () {
      ConversationMessage at(
        String id, {
        List<Map<String, dynamic>> reactions = const [],
        bool recalled = false,
        String? readAt,
      }) => ConversationMessage.fromJson(
        messageJson(
          id,
          reactions: reactions,
          recalled: recalled,
          readAt: readAt,
        ),
      );
      final current = [at('a'), at('b'), at('c')];
      final merged = mergeNewestPage(
        current,
        [
          at(
            'b',
            reactions: [
              {'emoji': '👍', 'mine': false},
            ],
          ),
          at('c', readAt: '2026-11-10T09:00:00.000Z'),
        ],
        changed: [at('a', recalled: true)],
      );
      expect(merged[0].recalled, isTrue);
      expect(merged[1].reactions.single.emoji, '👍');
      expect(merged[2].readAt, isNotNull);
      // Unchanged ones keep their object.
      final again = mergeNewestPage(merged, [
        at(
          'b',
          reactions: [
            {'emoji': '👍', 'mine': false},
          ],
        ),
      ]);
      expect(identical(again[1], merged[1]), isTrue);
    });

    // A sync that read the room just before my reaction comes back after
    // it: its older copy must not take the reaction away (the side that
    // reacted gets no hint to put it back).
    test('an older copy from a slow sync does not undo a newer change', () {
      final reacted = ConversationMessage.fromJson(
        messageJson(
          'a',
          reactions: [
            {'emoji': '👍', 'mine': true},
          ],
          changedAt: '2026-11-10T09:00:05.000Z',
        ),
      );
      final stale = ConversationMessage.fromJson(
        messageJson('a', changedAt: '2026-11-10T09:00:00.000Z'),
      );
      final merged = mergeNewestPage([reacted], [stale]);
      expect(identical(merged.single, reacted), isTrue);
      expect(merged.single.reactions.single.emoji, '👍');

      // A newer copy still wins: the other side reacted afterwards.
      final newer = ConversationMessage.fromJson(
        messageJson(
          'a',
          reactions: [
            {'emoji': '❤️', 'mine': false},
          ],
          changedAt: '2026-11-10T09:00:09.000Z',
        ),
      );
      expect(
        mergeNewestPage([reacted], [newer]).single.reactions.single.emoji,
        '❤️',
      );
    });

    test('reads replies, reactions and voice clips', () {
      final message = ConversationMessage.fromJson(
        messageJson(
          'v',
          type: 'voice',
          attachments: [
            attachmentJson(mimeType: 'audio/webm', durationMs: 4200),
          ],
          replyTo: {
            'messageId': 'a',
            'mine': true,
            'excerpt': '',
            'hasAttachments': true,
            'type': 'file',
            'recalled': true,
          },
          reactions: [
            {'emoji': '❤️', 'mine': true},
          ],
        ),
      );
      expect(message.type, MessageType.voice);
      expect(message.attachments.single.isAudio, isTrue);
      expect(message.attachments.single.durationMs, 4200);
      expect(message.replyTo!.recalled, isTrue);
      expect(message.myReaction!.emoji, '❤️');
    });

    test('a message or missed call opens the room', () {
      AppNotification note(String type, Map<String, dynamic> data) =>
          AppNotification(
            id: 1,
            type: type,
            data: data,
            createdAt: DateTime(2026),
          );
      expect(
        messagingNotificationTarget(
          note('new_message', {'conversationSlug': 'c1'}),
          UserRole.user,
        ),
        Routes.conversation('c1'),
      );
      // Older rows only knew the consultation.
      expect(
        messagingNotificationTarget(
          note('call_missed', {'consultationSlug': 's1'}),
          UserRole.lawyer,
        ),
        Routes.lawyerConsultation('s1'),
      );
      expect(
        messagingNotificationTarget(
          note('new_message', {'consultationSlug': 's1'}),
          UserRole.user,
        ),
        Routes.consultation('s1'),
      );
      expect(
        messagingNotificationTarget(note('topup_succeeded', {}), UserRole.user),
        isNull,
      );
    });
  });

  group('room', () {
    test('opens the room, reads it oldest first and marks it read', () async {
      stubRoom(
        backend,
        room: roomJson(unread: 1),
        messages: [messageJson('m2'), messageJson('m1', mine: true)],
      );
      await openRoom();
      expect([for (final m in room().messages) m.id], ['m1', 'm2']);
      expect(room().room!.unreadCount, 1);
      // Once on entering, once more for the unread message.
      expect(backend.requestsTo('POST $path/open'), hasLength(2));
    });

    test('reads back a page at a time', () async {
      stubRoom(backend);
      backend.on('GET $path/messages', (request) {
        return request.queryParameters['before'] == 'c1'
            ? messagePage([messageJson('m1')], nextBefore: null)
            : messagePage([messageJson('m2')], nextBefore: 'c1');
      });
      final controller = await openRoom();
      expect(room().olderCursor, 'c1');
      await controller.loadOlder();
      expect([for (final m in room().messages) m.id], ['m1', 'm2']);
      expect(room().olderCursor, isNull);
      // A sync after reading back keeps the older page.
      await controller.reload();
      expect([for (final m in room().messages) m.id], ['m1', 'm2']);
    });

    test('sends a text with a client message id', () async {
      stubRoom(backend);
      backend.on('POST $path/messages', (request) {
        final body = request.data as Map<String, dynamic>;
        return FakeResponse.ok(
          messageJson('m9', content: body['content'] as String, mine: true),
        );
      });
      final controller = await openRoom();
      expect(await controller.send('  Chào luật sư  '), isTrue);
      final sent = backend.requestsTo('POST $path/messages').single.data as Map;
      expect(sent['content'], 'Chào luật sư');
      expect(sent['clientMessageId'], hasLength(36));
      expect(room().messages.last.content, 'Chào luật sư');
      expect(await controller.send('   '), isFalse);
    });

    test('a refused send keeps the text and says why', () async {
      stubRoom(backend);
      backend.on(
        'POST $path/messages',
        (_) => FakeResponse.error(403, 'Phiên tư vấn đã kết thúc.'),
      );
      final controller = await openRoom();
      expect(await controller.send('Chào'), isFalse);
      expect(room().sendError!.message, 'Phiên tư vấn đã kết thúc.');
      expect(room().sending, isFalse);
    });

    test('checks picked files, then sends them with the caption', () async {
      stubRoom(backend);
      backend.on(
        'POST $path/messages/file',
        (_) => FakeResponse.ok(
          messageJson('m9', mine: true, attachments: [attachmentJson()]),
        ),
      );
      final controller = await openRoom();

      controller.addFiles([pickedFile('big.pdf', maxMessageFileBytes + 1)]);
      expect(room().draftError, DraftFileError.tooLarge);
      expect(room().drafts, isEmpty);

      controller.addFiles([pickedFile('a.pdf'), pickedFile('b.docx')]);
      expect(room().draftError, DraftFileError.unsupported);
      expect([for (final f in room().drafts) f.name], ['a.pdf']);

      controller.addFiles([for (var i = 0; i < 5; i++) pickedFile('p$i.jpg')]);
      expect(room().draftError, DraftFileError.tooMany);
      expect(room().drafts, hasLength(maxMessageFiles));
      controller.removeDraft(0);
      expect(room().drafts, hasLength(4));

      expect(await controller.send('Hợp đồng đây'), isTrue);
      final form =
          backend.requestsTo('POST $path/messages/file').single.data
              as FormData;
      expect(form.files, hasLength(4));
      expect(form.files.first.value.contentType.toString(), 'image/jpeg');
      expect(Map.fromEntries(form.fields)['caption'], 'Hợp đồng đây');
      expect(room().drafts, isEmpty);
    });
  });

  test('the inbox and the unread count come from the backend', () async {
    stubThreads(backend, () => [threadJson(unread: 3)]);
    backend.on(
      'GET /conversations/unread-count',
      (_) => FakeResponse.ok({'count': 3}),
    );
    final service = container.read(conversationServiceProvider);
    final page = await service.threads();
    expect(page.threads.single.unreadCount, 3);
    expect(page.nextCursor, isNull);
    expect(await service.unreadCount(), 3);
  });

  group('inbox pages', () {
    late List<Map<String, dynamic>> threads;
    late ProviderContainer signedIn;

    setUp(() {
      threads = [
        for (var i = 0; i < 25; i++)
          threadJson(slug: 'thread-$i', name: 'Khách số $i'),
      ];
      stubThreads(backend, () => threads);
      signedIn = ProviderContainer(
        overrides: [
          ...testOverrides(backend, MemorySessionStore()),
          chatUserIdProvider.overrideWithValue('7'),
        ],
      );
      addTearDown(signedIn.dispose);
      signedIn.listen(inboxProvider, (_, _) {});
    });

    List<String> slugs() => [
      for (final thread in signedIn.read(inboxProvider).threads!)
        thread.conversationSlug,
    ];

    test('loads the next page, and a refresh keeps it', () async {
      await pumpEventQueue();
      expect(slugs(), hasLength(20));
      expect(signedIn.read(inboxProvider).hasMore, isTrue);

      await signedIn.read(inboxProvider.notifier).loadMore();
      expect(slugs(), [for (var i = 0; i < 25; i++) 'thread-$i']);
      expect(signedIn.read(inboxProvider).hasMore, isFalse);

      // A message in the last thread moves it to the top: the refresh
      // lays the new first page over the rest instead of starting over.
      threads = [threads.last, ...threads.take(24)];
      await signedIn.read(inboxProvider.notifier).refresh();
      expect(slugs(), ['thread-24', for (var i = 0; i < 24; i++) 'thread-$i']);
    });

    test('a search starts over from its own first page', () async {
      await pumpEventQueue();
      await signedIn.read(inboxProvider.notifier).search('KHACH SO 12');
      expect(signedIn.read(inboxProvider).search, 'KHACH SO 12');
      expect(slugs(), ['thread-12']);
      await signedIn.read(inboxProvider.notifier).search('');
      expect(slugs(), hasLength(20));
    });
  });
}
