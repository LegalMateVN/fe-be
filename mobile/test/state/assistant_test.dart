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
        'messages': [
          {'_id': 'b', 'role': 'assistant', 'content': 'Trả lời'},
          {'_id': 'a', 'role': 'user', 'content': 'Câu hỏi'},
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

  test('starts over when the user signs out', () async {
    await started();
    expect(state().sessions, isNotEmpty);

    backend.on('POST /auth/logout', (_) => FakeResponse.ok(null));
    await container.read(authControllerProvider.notifier).logout();

    expect(state().sessions, isEmpty);
  });
}
