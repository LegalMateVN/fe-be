import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/services/device_input_service.dart';
import 'package:legalmate/state/composer_state.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';

class _FakePicker implements AttachmentPicker {
  @override
  Future<List<PickedFile>> pickDocuments({
    List<String> extensions = assistantDocumentExtensions,
  }) async => [
    (name: 'hop-dong.pdf', bytes: Uint8List.fromList([37, 80, 68, 70])),
  ];

  @override
  Future<List<PickedFile>> pickImages() async => [];

  @override
  Future<PickedFile?> takePhoto() async => null;
}

class _FakeVoice implements VoiceInput {
  @override
  Future<VoiceError?> start({
    required String languageCode,
    required void Function(String text) onText,
    required void Function() onStopped,
  }) async {
    onText('quyền thừa kế');
    return null;
  }

  @override
  Future<void> stop() async {}
}

// The web assistant's tools on the app: thinking level, attachments,
// voice, conversation search and rename, the answer's actions.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;

  setUp(() {
    backend = FakeBackend()
      ..on(
        'GET /chats/sessions',
        (_) => FakeResponse.ok({
          'pinned': [],
          'recent': [
            {
              'id': 4,
              'slug': 's4',
              'title': 'Thừa kế nhà đất',
              'isPinned': false,
            },
            {
              'id': 5,
              'slug': 's5',
              'title': 'Hợp đồng thuê',
              'isPinned': false,
            },
          ],
          'nextCursor': null,
        }),
      )
      ..on('GET /legal-topics', (_) => FakeResponse.ok(const []))
      ..on(
        'GET /thinking-levels',
        (_) => FakeResponse.ok([
          {
            'id': 1,
            'labelVi': 'Nhanh',
            'labelEn': 'Fast',
            'targetWords': 150,
            'isDefault': true,
          },
          {
            'id': 2,
            'labelVi': 'Sâu',
            'labelEn': 'Deep',
            'targetWords': 900,
            'isMostUsed': true,
          },
        ]),
      )
      ..on(
        'POST /chats/attachments',
        (_) => FakeResponse.ok({
          'objectKey': 'staging/hop-dong.pdf',
          'fileName': 'hop-dong.pdf',
          'mimeType': 'application/pdf',
          'size': 4,
          'extractedText': 'Điều 1',
          'isImage': false,
          'error': null,
        }),
      )
      ..on(
        'POST /chats/sessions',
        (_) => FakeResponse.ok({'id': 9, 'slug': 's9', 'title': ''}),
      )
      ..on(
        'POST /chats/sessions/9/messages/stream',
        (_) => const FakeResponse.sse([
          {
            'type': 'citations',
            'citations': [
              {
                'index': 1,
                'content': 'Article 651 ...',
                'document_title': 'Civil Code',
                'document_id': 12,
                'page': 300,
              },
            ],
          },
          {'type': 'chunk', 'text': 'Children inherit first [[1]].'},
          {
            'type': 'message_saved',
            'messageId': 'm1',
            'language': 'Vietnamese',
          },
        ]),
      )
      ..on(
        'PATCH /chats/sessions/5',
        (request) => FakeResponse.ok({
          'id': 5,
          'slug': 's5',
          'title': (request.data as Map)['title'],
          'isPinned': false,
        }),
      );
    stubCatalog(backend);
    store = MemorySessionStore();
    signedInAs(backend, store, userJson());
  });

  Future<void> openAssistant(WidgetTester tester) async {
    await pumpTestApp(
      tester,
      backend,
      store,
      height: 1200,
      overrides: [
        attachmentPickerProvider.overrideWithValue(_FakePicker()),
        voiceInputProvider.overrideWithValue(_FakeVoice()),
      ],
    );
    await tester.tap(find.byKey(const Key('nav.AI')));
    await tester.pumpAndSettle();
  }

  testWidgets('asks with a thinking level, a file and voice input', (
    tester,
  ) async {
    await openAssistant(tester);

    // The default level, then the deeper one.
    expect(find.text('Fast'), findsOneWidget);
    await tester.tap(find.byKey(const Key('assistant.thinkingLevel')));
    await tester.pumpAndSettle();
    expect(find.text('Trusted by most users'), findsOneWidget);
    await tester.tap(find.byKey(const Key('thinkingLevel.2')));
    await tester.pumpAndSettle();
    expect(find.text('Deep'), findsOneWidget);

    await tester.tap(find.byKey(const Key('assistant.attach')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('attach.documents')));
    await tester.pumpAndSettle();
    expect(find.text('hop-dong.pdf'), findsOneWidget);
    expect(find.text('Ready'), findsOneWidget);

    await tester.tap(find.byKey(const Key('assistant.mic')));
    await tester.pumpAndSettle();
    expect(find.text('quyền thừa kế'), findsOneWidget);
    expect(find.byKey(const Key('assistant.wordCount')), findsOneWidget);

    await tester.tap(find.byKey(const Key('assistant.send')));
    await tester.pumpAndSettle();

    final body =
        backend.requestsTo('POST /chats/sessions/9/messages/stream').single.data
            as Map<String, dynamic>;
    expect(body['content'], 'quyền thừa kế');
    expect(body['thinkingLevelId'], 2);
    expect(
      (body['attachments'] as List).single['objectKey'],
      'staging/hop-dong.pdf',
    );

    // The answer: sources labelled in its language, copy / retry / Word.
    expect(find.text('Nguồn'), findsOneWidget);
    expect(find.byKey(const Key('answer.copy.m1')), findsOneWidget);
    expect(find.byKey(const Key('answer.retry')), findsOneWidget);
    expect(find.byKey(const Key('answer.more.m1')), findsOneWidget);
    // The composer is empty again.
    expect(find.text('hop-dong.pdf'), findsOneWidget); // in the question

    await tester.tap(find.byKey(const Key('citation.1')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('citation.openDocument')), findsOneWidget);
  });

  testWidgets('searches conversations without accents and renames one', (
    tester,
  ) async {
    await openAssistant(tester);
    await tester.tap(find.byKey(const Key('assistant.history')));
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('sessions.search')), 'thua ke');
    await tester.pumpAndSettle();
    expect(find.text('Thừa kế nhà đất'), findsOneWidget);
    expect(find.text('Hợp đồng thuê'), findsNothing);

    await tester.enterText(find.byKey(const Key('sessions.search')), '');
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('session.more.5')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('sessionAction.rename')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('rename.field')), 'Thuê nhà');
    await tester.tap(find.byKey(const Key('rename.save')));
    await tester.pumpAndSettle();

    expect(backend.requestsTo('PATCH /chats/sessions/5').single.data, {
      'title': 'Thuê nhà',
    });
    expect(find.text('Thuê nhà'), findsOneWidget);
  });
}
