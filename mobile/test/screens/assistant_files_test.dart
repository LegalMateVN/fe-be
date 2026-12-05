import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/screens/assistant/answer_pdf_screen.dart';
import 'package:legalmate/services/chat_service.dart';
import 'package:legalmate/services/core/api_exception.dart';
import 'package:legalmate/services/file_opener.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';

// What the phone was asked to show or share.
class _FakeOpener implements FileOpener {
  final opened = <(String, List<int>)>[];
  final shared = <(String, List<int>)>[];

  @override
  Future<void> open(List<int> bytes, String fileName) async =>
      opened.add((fileName, bytes));

  @override
  Future<void> share(List<int> bytes, String fileName, {Rect? origin}) async =>
      shared.add((fileName, bytes));
}

const _docx =
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
// A 1x1 PNG, for the image thumbnail.
final _png = base64Decode(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
);

// The assistant's files on the app: the answer as a Word file and the
// attachments of a question, downloaded through the API (not the web's
// BACKEND_PUBLIC_URL links, out of a phone's reach on localhost) and
// handed to the phone's viewer or share sheet.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late _FakeOpener opener;

  setUp(() {
    opener = _FakeOpener();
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
          ],
          'nextCursor': null,
        }),
      )
      ..on(
        'GET /chats/sessions/4/messages',
        (_) => FakeResponse.ok({
          'messages': [
            {
              '_id': 'q1',
              'role': 'user',
              'content': 'Xem giúp hợp đồng',
              'attachments': [
                {
                  'objectKey': 'chat-attachments/committed/7/a.docx',
                  'fileName': 'hop-dong.docx',
                  'mimeType': _docx,
                  'size': 6000,
                },
                {
                  'objectKey': 'chat-attachments/committed/7/b.png',
                  'fileName': 'so-do.png',
                  'mimeType': 'image/png',
                  'size': 68,
                },
              ],
            },
            {'_id': 'm1', 'role': 'assistant', 'content': 'Con được thừa kế.'},
          ],
          'nextCursor': null,
        }),
      )
      ..on('GET /legal-topics', (_) => FakeResponse.ok(const []))
      ..on('GET /thinking-levels', (_) => FakeResponse.ok(const []))
      ..on(
        'GET /chats/sessions/4/messages/m1/export',
        (_) => FakeResponse.file(
          utf8.encode('PK docx'),
          headers: {
            'Content-Type': _docx,
            'Content-Disposition': "attachment; filename*=UTF-8''Th%E1%BB%ABa%20k%E1%BA%BF%20nh%C3%A0%20%C4%91%E1%BA%A5t.docx",
          },
        ),
      )
      ..on(
        'GET /chats/sessions/4/messages/m1/export/pdf',
        (_) => FakeResponse.file(
          utf8.encode('%PDF-1.7'),
          headers: {'Content-Type': 'application/pdf'},
        ),
      )
      ..on('GET /chats/attachments/content', (request) {
        final key = request.queryParameters['objectKey'] as String;
        return key.endsWith('.png')
            ? FakeResponse.file(_png, headers: {'Content-Type': 'image/png'})
            // A DOCX attachment comes back converted, as raw-file serves it.
            : FakeResponse.file(
                utf8.encode('%PDF-1.4'),
                headers: {'Content-Type': 'application/pdf'},
              );
      });
    stubCatalog(backend);
    store = MemorySessionStore();
    signedInAs(backend, store, userJson());
  });

  Future<void> openConversation(WidgetTester tester) async {
    await pumpTestApp(
      tester,
      backend,
      store,
      height: 1200,
      overrides: [fileOpenerProvider.overrideWithValue(opener)],
    );
    await tester.tap(find.byKey(const Key('nav.AI')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('assistant.history')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Thừa kế nhà đất'));
    await tester.pumpAndSettle();
  }

  Future<void> pickExport(WidgetTester tester, String item) async {
    await tester.tap(find.byKey(const Key('answer.more.m1')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(Key(item)));
    await tester.pumpAndSettle();
  }

  // "View" shows the Word file in the app as the PDF the backend made of
  // it, instead of handing the .docx to the phone: many Android phones have
  // no app that opens Word files (the PDF itself is checked on a device,
  // integration_test/assistant_files_test.dart).
  testWidgets('views the answer in the app as a PDF of the Word file', (
    tester,
  ) async {
    await openConversation(tester);
    await tester.tap(find.byKey(const Key('answer.more.m1')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('answer.exportView')));
    // Not pumpAndSettle: the screen waits on the temporary directory, a
    // plugin the widget test doesn't run, so its spinner never settles.
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }

    expect(find.byType(AnswerPdfScreen), findsOneWidget);
    expect(
      backend.requestsTo('GET /chats/sessions/4/messages/m1/export/pdf'),
      hasLength(1),
    );
    expect(
      backend.requestsTo('GET /chats/sessions/4/messages/m1/export'),
      isEmpty,
    );
    expect(opener.opened, isEmpty);
    expect(opener.shared, isEmpty);
  });

  testWidgets('when the PDF cannot be made, says so and offers the Word file', (
    tester,
  ) async {
    backend.on(
      'GET /chats/sessions/4/messages/m1/export/pdf',
      (_) => FakeResponse.error(
        503,
        'Không hiển thị được tài liệu này, vui lòng thử lại sau',
      ),
    );
    await openConversation(tester);
    await pickExport(tester, 'answer.exportView');

    expect(find.byKey(const Key('answer.pdfFailed')), findsOneWidget);
    expect(
      find.text('Không hiển thị được tài liệu này, vui lòng thử lại sau'),
      findsOneWidget,
    );
    await tester.tap(find.byKey(const Key('answer.pdfShareWord')));
    await tester.pumpAndSettle();
    expect(opener.shared.single.$1, 'Thừa kế nhà đất.docx');
    expect(utf8.decode(opener.shared.single.$2), 'PK docx');
  });

  // The Excel file is offered in the "⋯" menu only for an answer with a
  // table: one sheet per table, made by the backend, handed to the share
  // sheet like the Word file.
  testWidgets('offers no Excel file for an answer without a table', (
    tester,
  ) async {
    await openConversation(tester);
    await tester.tap(find.byKey(const Key('answer.more.m1')));
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('answer.exportDownload')), findsOneWidget);
    expect(find.byKey(const Key('answer.exportExcel')), findsNothing);
  });

  testWidgets('shares the Excel file of an answer with a table', (
    tester,
  ) async {
    backend
      ..on(
        'GET /chats/sessions/4/messages',
        (_) => FakeResponse.ok({
          'messages': [
            {
              '_id': 'm1',
              'role': 'assistant',
              'content': 'Bảng:\n\n| Khách | Tiền |\n|---|---:|\n| A | 1.000 |',
            },
          ],
          'nextCursor': null,
        }),
      )
      ..on(
        'GET /chats/sessions/4/messages/m1/export/xlsx',
        (_) => FakeResponse.file(
          utf8.encode('PK xlsx'),
          headers: {
            'Content-Disposition': "attachment; filename*=UTF-8''Th%E1%BB%ABa%20k%E1%BA%BF%20nh%C3%A0%20%C4%91%E1%BA%A5t.xlsx",
          },
        ),
      );
    await openConversation(tester);

    await pickExport(tester, 'answer.exportExcel');

    expect(opener.shared.single.$1, 'Thừa kế nhà đất.xlsx');
    expect(utf8.decode(opener.shared.single.$2), 'PK xlsx');
  });

  testWidgets('saves or shares the Word file through the share sheet', (
    tester,
  ) async {
    await openConversation(tester);
    await pickExport(tester, 'answer.exportDownload');

    expect(opener.shared.single.$1, 'Thừa kế nhà đất.docx');
    expect(opener.opened, isEmpty);
  });

  testWidgets('says why when the Word file cannot be made', (tester) async {
    backend.on(
      'GET /chats/sessions/4/messages/m1/export',
      (_) => FakeResponse.error(
        503,
        'Không tạo được file Word, vui lòng thử lại sau',
      ),
    );
    await openConversation(tester);
    await pickExport(tester, 'answer.exportDownload');

    expect(
      find.text('Không tạo được file Word, vui lòng thử lại sau'),
      findsOneWidget,
    );
    expect(opener.shared, isEmpty);
  });

  testWidgets('opens a sent DOCX as the PDF the backend made of it', (
    tester,
  ) async {
    await openConversation(tester);
    // The image thumbnail came through the API too.
    expect(
      backend
          .requestsTo('GET /chats/attachments/content')
          .map((request) => request.queryParameters['objectKey']),
      contains('chat-attachments/committed/7/b.png'),
    );
    expect(
      find.descendant(
        of: find.byKey(const Key('sent.so-do.png')),
        matching: find.byType(Image),
      ),
      findsOneWidget,
    );

    await tester.tap(find.byKey(const Key('sent.hop-dong.docx')));
    await tester.pumpAndSettle();
    expect(opener.opened.single.$1, 'hop-dong.pdf');
    expect(utf8.decode(opener.opened.single.$2), '%PDF-1.4');
  });

  group('downloads', () {
    test('reads the file name the backend gives', () {
      expect(
        fileNameFromDisposition(
          "attachment; filename*=UTF-8''Chia%20%C4%91%E1%BA%A5t.docx",
        ),
        'Chia đất.docx',
      );
      expect(
        fileNameFromDisposition('inline; filename="hop%20dong.pdf"'),
        'hop dong.pdf',
      );
      expect(fileNameFromDisposition(null), isNull);
    });

    test('reads the error message of a failed file download', () {
      final error = ApiException.fromDio(
        DioException(
          requestOptions: RequestOptions(),
          response: Response(
            requestOptions: RequestOptions(),
            statusCode: 503,
            data: utf8.encode(
              jsonEncode({
                'data': null,
                'statusCode': 503,
                'message': 'Không hiển thị được tài liệu này',
              }),
            ),
          ),
        ),
      );
      expect(error.statusCode, 503);
      expect(error.message, 'Không hiển thị được tài liệu này');
    });
  });
}
