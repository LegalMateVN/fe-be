import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/auth.dart';
import 'package:legalmate/models/chat.dart';
import 'package:legalmate/state/assistant_state.dart';
import 'package:legalmate/state/auth_state.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';

void main() {
  late FakeBackend backend;
  late ProviderContainer container;

  setUp(() async {
    backend = FakeBackend()
      ..on(
        'GET /chats/sessions',
        (_) => FakeResponse.ok({
          'pinned': [
            {'id': 1, 'slug': 's1', 'title': 'Pinned', 'isPinned': true},
          ],
          'recent': [
            {'id': 2, 'slug': 's2', 'title': 'Older', 'isPinned': false},
          ],
          'nextCursor': null,
        }),
      )
      ..on(
        'POST /chats/sessions',
        (_) => FakeResponse.ok({
          'id': 9,
          'slug': 's9',
          'title': '',
          'isPinned': false,
        }),
      );
    container = testContainer(backend, MemorySessionStore());
    container.read(authControllerProvider);
    await pumpEventQueue();
    await container
        .read(authSessionProvider)
        .start(LoginResult.fromJson(sessionJson()));
    await pumpEventQueue();
  });

  tearDown(() => container.dispose());

  AssistantState state() => container.read(assistantProvider);
  AssistantController controller() =>
      container.read(assistantProvider.notifier);

  Future<void> started() async {
    container.read(assistantProvider);
    await pumpEventQueue();
  }

  test('lists the conversations, pinned first', () async {
    await started();
    expect(state().sessions.map((s) => s.title), ['Pinned', 'Older']);
  });

  test(
    'the first question creates the conversation and streams the answer',
    () async {
      backend.on(
        'POST /chats/sessions/9/messages/stream',
        (_) => const FakeResponse.sse([
          {
            'type': 'citations',
            'citations': [
              {
                'index': 1,
                'content': 'Điều 651...',
                'document_title': 'Bộ luật Dân sự',
              },
            ],
          },
          {'type': 'chunk', 'text': 'Theo Điều 651 '},
          {'type': 'chunk', 'text': '[[1]], con được hưởng.'},
          {
            'type': 'message_saved',
            'messageId': 'm-1',
            'status': 'no_context',
            'practiceArea': 'thua-ke',
            'lawyers': null,
          },
          {'type': 'title_done', 'title': 'Thừa kế'},
        ]),
      );
      await started();

      await controller().send('  Ai được hưởng thừa kế?  ');

      final request = backend
          .requestsTo('POST /chats/sessions/9/messages/stream')
          .single;
      expect(request.data, {
        'role': 'user',
        'content': 'Ai được hưởng thừa kế?',
      });
      expect(request.headers['Authorization'], 'Bearer access-1');
      expect(state().session?.title, 'Thừa kế');
      expect(state().sessions.map((s) => s.title), [
        'Pinned',
        'Thừa kế',
        'Older',
      ]);
      expect(state().sending, isFalse);

      final answer = state().messages.last;
      expect(answer.id, 'm-1');
      expect(answer.content, 'Theo Điều 651 [[1]], con được hưởng.');
      expect(answer.citations.single.documentTitle, 'Bộ luật Dân sự');
      expect(answer.status, AnswerStatus.noContext);
      expect(answer.practiceArea, 'thua-ke');
      expect(answer.pending, isFalse);
      expect(state().messages.first.content, 'Ai được hưởng thừa kế?');
    },
  );

  test(
    'the answer is done once saved, while the title is still coming',
    () async {
      backend.on(
        'POST /chats/sessions/9/messages/stream',
        (_) => const FakeResponse.sse([
          {'type': 'chunk', 'text': 'Tuần này anh có 3 lịch.'},
          {'type': 'message_saved', 'messageId': 'm-1', 'status': 'staff_data'},
        ], keepsOpen: true),
      );
      await started();

      final sent = controller().send('Tuần này tôi có lịch nào?');
      await pumpEventQueue();

      final answer = state().messages.last;
      expect(answer.id, 'm-1');
      expect(answer.pending, isFalse);
      expect(state().sending, isFalse);

      // Leaving the conversation closes the stream still open for the title.
      controller().stop();
      await sent;
    },
  );

  test('stopping before the first word drops the empty answer', () async {
    final reply = Completer<FakeResponse>();
    backend.on('POST /chats/sessions/9/messages/stream', (_) => reply.future);
    await started();

    final sent = controller().send('Thừa kế thế nào?');
    await pumpEventQueue();
    expect(state().messages.last.pending, isTrue);

    controller().stop();

    expect(state().sending, isFalse);
    expect(state().messages.map((m) => m.role), [ChatRole.user]);
    reply.complete(const FakeResponse.sse([]));
    await sent;
    expect(state().messages.map((m) => m.role), [ChatRole.user]);
  });

  test('an error event or a failed request shows as an error answer', () async {
    backend.on(
      'POST /chats/sessions/9/messages/stream',
      (_) => const FakeResponse.sse([
        {'type': 'error', 'message': 'Dịch vụ AI đang bận'},
      ]),
    );
    await started();
    await controller().send('Hỏi');
    expect(state().messages.last.status, AnswerStatus.error);
    expect(state().messages.last.content, 'Dịch vụ AI đang bận');

    backend.on(
      'POST /chats/sessions/9/messages/stream',
      (_) => FakeResponse.error(400, 'Nội dung quá dài'),
    );
    await controller().send('Hỏi lại');
    expect(state().messages.last.status, AnswerStatus.error);
    expect(state().messages.last.content, 'Nội dung quá dài');
    expect(state().sending, isFalse);
  });

  test('opening a conversation shows its messages oldest first', () async {
    backend.on(
      'GET /chats/sessions/2/messages',
      (_) => FakeResponse.ok({
        // Oldest first, as the backend really sends them.
        'messages': [
          {'_id': 'a', 'role': 'user', 'content': 'Câu hỏi'},
          {'_id': 'b', 'role': 'assistant', 'content': 'Trả lời'},
        ],
        'nextCursor': null,
      }),
    );
    await started();

    await controller().openSession(state().sessions.last);

    expect(state().messages.map((m) => m.content), ['Câu hỏi', 'Trả lời']);
    controller().newChat();
    expect(state().session, isNull);
    expect(state().messages, isEmpty);
  });

  test(
    '👍/👎: loads the stored rating, re-rates, and reverts on failure',
    () async {
      backend.on(
        'GET /chats/sessions/2/messages',
        (_) => FakeResponse.ok({
          'messages': [
            {'_id': 'a', 'role': 'user', 'content': 'Câu hỏi'},
            {
              '_id': 'b',
              'role': 'assistant',
              'content': 'Trả lời',
              'feedback': {'rating': 'up', 'reasonCode': null, 'reason': null},
            },
          ],
          'nextCursor': null,
        }),
      );
      backend.on(
        'POST /chats/messages/b/feedback',
        (request) => FakeResponse.ok(
          (request.data as Map)['rating'] == null ? null : request.data,
        ),
      );
      await started();
      await controller().openSession(state().sessions.last);
      expect(state().messages.last.feedback?.rating, 'up');

      expect(
        await controller().rateAnswer(
          'b',
          const MessageFeedback(
            rating: 'down',
            reasonCode: 'outdated',
            reason: 'Luật đã sửa',
          ),
        ),
        isTrue,
      );
      expect(backend.requestsTo('POST /chats/messages/b/feedback').last.data, {
        'rating': 'down',
        'reasonCode': 'outdated',
        'reason': 'Luật đã sửa',
      });
      expect(state().messages.last.feedback?.reasonCode, 'outdated');

      backend.on(
        'POST /chats/messages/b/feedback',
        (_) => FakeResponse.error(500, 'down'),
      );
      expect(await controller().rateAnswer('b', null), isFalse);
      expect(state().messages.last.feedback?.rating, 'down');
    },
  );

  test('older pages go above the loaded ones, all oldest first', () async {
    backend.on('GET /chats/sessions/2/messages', (request) {
      final cursor = request.queryParameters['cursor'];
      return FakeResponse.ok(
        cursor == null
            ? {
                'messages': [
                  {'_id': 'c', 'role': 'user', 'content': 'Câu 2'},
                  {'_id': 'd', 'role': 'assistant', 'content': 'Đáp 2'},
                ],
                'nextCursor': 'c',
              }
            : {
                'messages': [
                  {'_id': 'a', 'role': 'user', 'content': 'Câu 1'},
                  {'_id': 'b', 'role': 'assistant', 'content': 'Đáp 1'},
                ],
                'nextCursor': null,
              },
      );
    });
    await started();

    await controller().openSession(state().sessions.last);
    await controller().loadOlder();

    expect(state().messages.map((m) => m.content), [
      'Câu 1',
      'Đáp 1',
      'Câu 2',
      'Đáp 2',
    ]);
    expect(state().olderCursor, isNull);
  });

  test('starts over when the user signs out', () async {
    await started();
    expect(state().sessions, isNotEmpty);

    backend.on('POST /auth/logout', (_) => FakeResponse.ok(null));
    await container.read(authControllerProvider.notifier).logout();

    expect(state().sessions, isEmpty);
  });

  test(
    'sends the thinking level and attachments; keeps their final keys',
    () async {
      backend.on(
        'POST /chats/sessions/9/messages/stream',
        (_) => const FakeResponse.sse([
          {
            'type': 'attachments',
            'attachments': [
              {
                'objectKey': 'chats/9/a.pdf',
                'fileName': 'a.pdf',
                'mimeType': 'application/pdf',
                'size': 3,
              },
            ],
          },
          {'type': 'chunk', 'text': 'OK'},
          {'type': 'message_saved', 'messageId': 'm2', 'language': 'English'},
        ]),
      );
      await started();

      await controller().send(
        'Read this',
        thinkingLevelId: 2,
        attachments: const [
          ChatAttachment(
            objectKey: 'staging/a.pdf',
            fileName: 'a.pdf',
            mimeType: 'application/pdf',
            size: 3,
            extractedText: 'contract text',
          ),
        ],
      );

      final body =
          backend
                  .requestsTo('POST /chats/sessions/9/messages/stream')
                  .single
                  .data
              as Map<String, dynamic>;
      expect(body['thinkingLevelId'], 2);
      expect(body['attachments'], [
        {
          'objectKey': 'staging/a.pdf',
          'fileName': 'a.pdf',
          'mimeType': 'application/pdf',
          'size': 3,
          'extractedText': 'contract text',
        },
      ]);
      expect(
        state().messages.first.attachments.single.objectKey,
        'chats/9/a.pdf',
      );
      expect(state().messages.last.language, 'English');

      // "Try again" asks the same question with the same files.
      await controller().retryLast(thinkingLevelId: 2);
      final again =
          backend.requestsTo('POST /chats/sessions/9/messages/stream').last.data
              as Map<String, dynamic>;
      expect(again['content'], 'Read this');
      expect(
        (again['attachments'] as List).single['objectKey'],
        'chats/9/a.pdf',
      );
    },
  );

  test('renames, pins, reorders and loads more conversations', () async {
    backend
      ..on(
        'PATCH /chats/sessions/2',
        (request) => FakeResponse.ok({
          'id': 2,
          'slug': 's2',
          'title': (request.data as Map)['title'] ?? 'Older',
          'isPinned': (request.data as Map)['isPinned'] ?? false,
        }),
      )
      ..on('PATCH /chats/sessions/2/reorder', (_) => FakeResponse.ok(null));
    await started();

    await controller().renameSession(state().sessions[1], 'Renamed');
    expect(state().sessions[1].title, 'Renamed');

    await controller().togglePin(state().sessions[1]);
    expect(state().sessions.map((s) => '${s.id}:${s.isPinned}'), [
      '2:true',
      '1:true',
    ]);

    await controller().moveSession(state().sessions[0], 1);
    expect(state().sessions.map((s) => s.id), [1, 2]);
    expect(backend.requestsTo('PATCH /chats/sessions/2/reorder').single.data, {
      'prevSessionId': 1,
      'nextSessionId': null,
    });
  });

  test('a refused reorder puts the list back', () async {
    backend.on(
      'PATCH /chats/sessions/2/reorder',
      (_) => FakeResponse.error(400, 'Không sắp xếp được'),
    );
    await started();
    // Both unpinned for this one.
    final older = state().sessions[1];

    await expectLater(
      controller().moveSession(older, 0),
      throwsA(isA<Object>()),
    );
    expect(state().sessions.map((s) => s.id), [1, 2]);
  });
}
