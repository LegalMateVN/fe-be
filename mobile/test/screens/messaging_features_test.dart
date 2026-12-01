import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/services/voice_clip_service.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:legalmate/state/composer_state.dart';

import '../support/app_harness.dart';
import '../support/fakes_messaging.dart';

// The chat features on top of step 6 (phase2-data-model.md §3.2): call
// buttons that stay in the header, replies, reactions, unsending, "Seen",
// day lines, emoji, and voice messages — on a fake backend.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late FakeVoiceRecorder recorder;
  late FakeVoiceInput voice;
  late FakeClipPlayer player;
  const path = '/conversations/$conversationSlug';
  final now = DateTime.now().toUtc();
  final recent = now.subtract(const Duration(minutes: 5)).toIso8601String();
  final earlier = now.subtract(const Duration(minutes: 6)).toIso8601String();

  setUp(() async {
    await resetTestPreferences();
    recorder = FakeVoiceRecorder();
    voice = FakeVoiceInput();
    player = FakeClipPlayer();
    backend = FakeBackend()
      ..on(
        'GET /notifications/unread-count',
        (_) => FakeResponse.ok({'count': 0}),
      )
      ..on(
        'GET /wallets/me',
        (_) => FakeResponse.ok({'balance': 0, 'pendingBalance': 0}),
      )
      ..on(
        'GET /conversations/threads',
        (_) => FakeResponse.ok({
          'threads': [threadJson()],
          'nextCursor': null,
        }),
      );
    stubCatalog(backend);
    stubRoom(
      backend,
      messages: [
        messageJson(
          'm2',
          content: 'Có, anh gửi hợp đồng nhé',
          createdAt: recent,
          replyTo: {
            'messageId': 'm1',
            'mine': true,
            'excerpt': 'Em cần công chứng không?',
            'hasAttachments': false,
            'type': 'text',
            'recalled': false,
          },
          reactions: [
            {'emoji': '👍', 'mine': true},
          ],
        ),
        messageJson(
          'm1',
          content: 'Em cần công chứng không?',
          mine: true,
          createdAt: earlier,
          readAt: recent,
        ),
        messageJson(
          'm0',
          content: 'Tin hôm trước',
          createdAt: '2026-01-02T08:00:00.000Z',
        ),
      ],
    );
    store = MemorySessionStore();
  });

  Future<void> start(WidgetTester tester) async {
    signedInAs(backend, store, userJson());
    await pumpTestApp(
      tester,
      backend,
      store,
      height: 1200,
      overrides: [
        voiceRecorderProvider.overrideWithValue(recorder),
        clipPlayerFactoryProvider.overrideWithValue(() => player),
        voiceInputProvider.overrideWithValue(voice),
      ],
    );
    await tester.tap(find.byKey(const Key('home.messages')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('inbox.thread.$conversationSlug')));
    await tester.pumpAndSettle();
  }

  testWidgets('shows the quote, reactions, Seen and a line between days', (
    tester,
  ) async {
    await start(tester);
    expect(find.byKey(const Key('message.quote.m2')), findsOneWidget);
    expect(
      find.descendant(
        of: find.byKey(const Key('message.quote.m2')),
        matching: find.text('You'),
      ),
      findsOneWidget,
    );
    expect(find.byKey(const Key('message.reaction.m2.👍')), findsOneWidget);
    // Under my newest message only.
    expect(find.byKey(const Key('message.readStatus')), findsOneWidget);
    expect(find.textContaining('Seen'), findsOneWidget);
    // Two days in the thread: two lines, "Today" being one.
    expect(find.byKey(const Key('chat.dateLine')), findsNWidgets(2));
    expect(find.text('Today'), findsOneWidget);
  });

  testWidgets('lists calls in the thread, worded from this side', (
    tester,
  ) async {
    Map<String, dynamic> call(
      String id,
      bool mine,
      String outcome, [
      int seconds = 0,
    ]) => messageJson(
      id,
      type: 'call',
      content: '',
      mine: mine,
      createdAt: recent,
      readAt: recent,
      call: {'outcome': outcome, 'durationSeconds': seconds},
    );
    stubRoom(
      backend,
      messages: [
        call('c3', true, 'declined'),
        call('c2', false, 'missed'),
        call('c1', true, 'answered', 90),
        messageJson(
          'm1',
          content: 'Em gọi anh nhé',
          mine: true,
          createdAt: earlier,
          readAt: recent,
        ),
      ],
    );
    await start(tester);
    Finder inCall(String id, String text) => find.descendant(
      of: find.byKey(Key('chat.call.$id')),
      matching: find.textContaining(text),
    );
    expect(inCall('c1', 'Outgoing call'), findsOneWidget);
    expect(inCall('c1', '1 min 30 s'), findsOneWidget);
    // The lawyer called and we did not pick up.
    expect(inCall('c2', 'Missed call'), findsOneWidget);
    expect(inCall('c3', 'Call declined'), findsOneWidget);
    // "Seen" stays on the last message we actually wrote.
    expect(find.byKey(const Key('message.readStatus')), findsOneWidget);
    expect(
      find.descendant(
        of: find.byKey(const Key('chat.call.c3')),
        matching: find.byKey(const Key('message.readStatus')),
      ),
      findsNothing,
    );
    // A record of a call: no menu on a long press.
    await tester.longPress(find.byKey(const Key('chat.call.c1')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('message.react.👍')), findsNothing);
  });

  testWidgets('replies from the long-press menu, sending replyToId', (
    tester,
  ) async {
    backend.on(
      'POST $path/messages',
      (request) => FakeResponse.ok(
        messageJson(
          'm3',
          content: (request.data as Map)['content'] as String,
          mine: true,
          createdAt: now.toIso8601String(),
        ),
      ),
    );
    await start(tester);
    await tester.longPress(find.byKey(const Key('message.m2')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('message.menu.reply')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('chat.replyBar')), findsOneWidget);
    expect(find.text('Replying to Luật sư Trần B'), findsOneWidget);

    await tester.enterText(find.byKey(const Key('chat.input')), 'Vâng ạ');
    await tester.pump();
    await tester.tap(find.byKey(const Key('chat.send')));
    await tester.pumpAndSettle();
    final sent = backend.requestsTo('POST $path/messages').single;
    expect((sent.data as Map)['replyToId'], 'm2');
    expect(find.byKey(const Key('chat.replyBar')), findsNothing);
  });

  testWidgets('the held message pops up lit while its menu is open', (
    tester,
  ) async {
    await start(tester);
    double scaleOf(String id) => tester
        .widget<AnimatedScale>(
          find.descendant(
            of: find.byKey(Key('message.hold.$id')),
            matching: find.byType(AnimatedScale),
          ),
        )
        .scale;
    expect(scaleOf('m2'), 1);
    await tester.longPress(find.byKey(const Key('message.m2')));
    await tester.pumpAndSettle();
    // Only the held one is lifted, and the menu names it.
    expect(scaleOf('m2'), greaterThan(1));
    expect(scaleOf('m1'), 1);
    expect(
      tester.widget<Text>(find.byKey(const Key('message.menu.preview'))).data,
      'Có, anh gửi hợp đồng nhé',
    );
    // Closing the menu puts it back.
    await tester.tapAt(const Offset(20, 20));
    await tester.pumpAndSettle();
    expect(scaleOf('m2'), 1);
  });

  testWidgets(
    'a closed room is read-only: no reacting, replying or unsending',
    (tester) async {
      backend.on(
        'GET $path',
        (_) => FakeResponse.ok(
          roomJson(
            canSend: false,
            consultation: false,
            blockedReason: 'consultation_ended',
          ),
        ),
      );
      await start(tester);
      await tester.longPress(find.byKey(const Key('message.m1')));
      await tester.pumpAndSettle();
      // Only copying is left.
      expect(find.byKey(const Key('message.menu.copy')), findsOneWidget);
      expect(find.byKey(const Key('message.react.👍')), findsNothing);
      expect(find.byKey(const Key('message.menu.reply')), findsNothing);
      expect(find.byKey(const Key('message.menu.recall')), findsNothing);
      await tester.tapAt(const Offset(20, 20));
      await tester.pumpAndSettle();
      // Tapping my reaction no longer takes it off.
      await tester.tap(find.byKey(const Key('message.reaction.m2.👍')));
      await tester.pumpAndSettle();
      expect(backend.requestsTo('DELETE $path/messages/m2/reaction'), isEmpty);
      expect(backend.requestsTo('PUT $path/messages/m2/reaction'), isEmpty);
    },
  );

  testWidgets('swiping a message right starts a reply', (tester) async {
    await start(tester);
    await tester.drag(find.byKey(const Key('message.m2')), const Offset(90, 0));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('chat.replyBar')), findsOneWidget);
    await tester.tap(find.byKey(const Key('chat.replyCancel')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('chat.replyBar')), findsNothing);
  });

  testWidgets('reacts, and taking my reaction off sends a DELETE', (
    tester,
  ) async {
    backend
      ..on(
        'PUT $path/messages/m1/reaction',
        (_) => FakeResponse.ok(
          messageJson(
            'm1',
            content: 'Em cần công chứng không?',
            mine: true,
            createdAt: earlier,
            readAt: recent,
            reactions: [
              {'emoji': '❤️', 'mine': true},
            ],
            changedAt: now.toIso8601String(),
          ),
        ),
      )
      ..on(
        'DELETE $path/messages/m2/reaction',
        (_) => FakeResponse.ok(
          messageJson(
            'm2',
            content: 'Có, anh gửi hợp đồng nhé',
            createdAt: recent,
            changedAt: now.toIso8601String(),
          ),
        ),
      );
    await start(tester);
    await tester.longPress(find.byKey(const Key('message.m1')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('message.react.❤️')));
    await tester.pumpAndSettle();
    expect(
      (backend.requestsTo('PUT $path/messages/m1/reaction').single.data
          as Map)['emoji'],
      '❤️',
    );
    expect(find.byKey(const Key('message.reaction.m1.❤️')), findsOneWidget);

    await tester.tap(find.byKey(const Key('message.reaction.m2.👍')));
    await tester.pumpAndSettle();
    expect(
      backend.requestsTo('DELETE $path/messages/m2/reaction'),
      hasLength(1),
    );
    expect(find.byKey(const Key('message.reaction.m2.👍')), findsNothing);
  });

  testWidgets('unsends my message after confirming', (tester) async {
    backend.on(
      'POST $path/messages/m1/recall',
      (_) => FakeResponse.ok(
        messageJson(
          'm1',
          content: '',
          mine: true,
          createdAt: earlier,
          recalled: true,
          changedAt: now.toIso8601String(),
        ),
      ),
    );
    await start(tester);
    await tester.longPress(find.byKey(const Key('message.m1')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('message.menu.recall')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('dialog.confirm')));
    await tester.pumpAndSettle();
    expect(backend.requestsTo('POST $path/messages/m1/recall'), hasLength(1));
    expect(find.byKey(const Key('message.recalled.m1')), findsOneWidget);
    expect(find.text('This message was unsent'), findsOneWidget);
  });

  testWidgets("the other side's message cannot be unsent", (tester) async {
    await start(tester);
    await tester.longPress(find.byKey(const Key('message.m2')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('message.menu.recall')), findsNothing);
    expect(find.byKey(const Key('message.menu.copy')), findsOneWidget);
  });

  testWidgets('the emoji panel inserts at the caret', (tester) async {
    await start(tester);
    await tester.enterText(find.byKey(const Key('chat.input')), 'Cảm ơn');
    await tester.tap(find.byKey(const Key('chat.emoji')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('chat.emojiPanel')), findsOneWidget);
    await tester.tap(find.byKey(const Key('chat.emoji.😊')));
    await tester.pump();
    expect(find.text('Cảm ơn😊'), findsOneWidget);
  });

  testWidgets('records and sends a voice message, or discards it', (
    tester,
  ) async {
    backend.on(
      'POST $path/messages/voice',
      (_) => FakeResponse.ok(
        messageJson(
          'v1',
          content: '',
          mine: true,
          type: 'voice',
          createdAt: now.toIso8601String(),
          attachments: [
            attachmentJson(
              fileName: 'voice.m4a',
              mimeType: 'audio/mp4',
              size: 16,
              durationMs: 3000,
              waveform: [10, 60, 100, 40],
            ),
          ],
        ),
      ),
    );
    await start(tester);
    // One voice button, beside the send button: it opens the panel, set
    // to record by default.
    expect(find.byKey(const Key('chat.send')), findsOneWidget);
    expect(find.byKey(const Key('chat.voiceIcon.recording')), findsOneWidget);
    await tester.tap(find.byKey(const Key('chat.voice')));
    await tester.pump();
    expect(find.byKey(const Key('chat.voicePanel')), findsOneWidget);
    await tester.tap(find.byKey(const Key('chat.voiceAction')));
    await tester.pump();
    expect(find.byKey(const Key('chat.recording')), findsOneWidget);
    expect(find.byKey(const Key('chat.voicePanel')), findsNothing);
    await tester.tap(find.byKey(const Key('chat.recordingCancel')));
    await tester.pump();
    expect(recorder.cancelled, isTrue);
    expect(backend.requestsTo('POST $path/messages/voice'), isEmpty);

    await tester.tap(find.byKey(const Key('chat.voice')));
    await tester.pump();
    await tester.tap(find.byKey(const Key('chat.voiceAction')));
    await tester.pump();
    // What the microphone hears shows as live bars beside the timer.
    recorder
      ..hear(0.2)
      ..hear(0.9);
    await tester.pump(const Duration(milliseconds: 150));
    expect(find.byKey(const Key('chat.recordingLevels')), findsOneWidget);
    await tester.tap(find.byKey(const Key('chat.recordingSend')));
    await tester.pumpAndSettle();
    final form =
        backend.requestsTo('POST $path/messages/voice').single.data as FormData;
    // The recorder's levels go with the clip, comma-separated.
    expect(Map.fromEntries(form.fields)['waveform'], '10,60,100,40');
    expect(find.byKey(const Key('message.voiceWaveform')), findsOneWidget);
    expect(find.byKey(const Key('message.voice')), findsOneWidget);
    expect(find.text('0:03'), findsOneWidget);

    await tester.tap(find.byKey(const Key('message.voicePlay')));
    await tester.pump();
    expect(player.played.single, contains('raw-file'));
  });

  testWidgets('says the microphone was refused', (tester) async {
    recorder.error = RecorderError.permissionDenied;
    await start(tester);
    await tester.tap(find.byKey(const Key('chat.voice')));
    await tester.pump();
    await tester.tap(find.byKey(const Key('chat.voiceAction')));
    await tester.pump();
    expect(find.byKey(const Key('chat.recording')), findsNothing);
    expect(find.textContaining('Microphone access was denied'), findsOneWidget);
  });

  testWidgets('the voice panel switches to speech to text and remembers it', (
    tester,
  ) async {
    voice = FakeVoiceInput(words: 'cần công chứng');
    await start(tester);
    await tester.tap(find.byKey(const Key('chat.voice')));
    await tester.pump();
    await tester.tap(find.byKey(const Key('chat.voiceMode.dictation')));
    await tester.pump();
    // The button's icon follows the mode.
    expect(find.byKey(const Key('chat.voiceIcon.dictation')), findsOneWidget);
    expect(
      (await SharedPreferences.getInstance()).getString('chat.voiceMode'),
      'dictation',
    );
    await tester.tap(find.byKey(const Key('chat.voiceAction')));
    await tester.pump();
    expect(find.text('cần công chứng'), findsOneWidget);
    expect(find.byKey(const Key('chat.recording')), findsNothing);
    expect(recorder.recording, isFalse);
  });

  testWidgets('the composer buttons line up on a one-line box', (tester) async {
    await start(tester);
    double centre(String key) => tester.getCenter(find.byKey(Key(key))).dy;
    final box = centre('chat.inputBox');
    for (final key in [
      'chat.attach',
      'chat.emoji',
      'chat.voice',
      'chat.send',
    ]) {
      expect(centre(key), moreOrLessEquals(box, epsilon: 0.5), reason: key);
    }
    expect(tester.getSize(find.byKey(const Key('chat.inputBox'))).height, 46);
    // The voice button sits at the box's right end.
    expect(
      tester.getTopRight(find.byKey(const Key('chat.inputBox'))).dx -
          tester.getTopRight(find.byKey(const Key('chat.voice'))).dx,
      lessThan(4),
    );
  });

  testWidgets('starts in the remembered voice mode', (tester) async {
    await resetTestPreferences({'chat.voiceMode': 'dictation'});
    await start(tester);
    expect(find.byKey(const Key('chat.voiceIcon.dictation')), findsOneWidget);
  });
}
