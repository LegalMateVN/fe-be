import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/services/core/sse.dart';

void main() {
  Stream<List<int>> chunks(List<List<int>> parts) => Stream.fromIterable(parts);

  test('reads the data of each event, across chunk boundaries', () async {
    final text =
        'data: {"type":"chunk","text":"Điều 1"}\n\n'
        ': keep-alive\n\n'
        'event: message\ndata: {"type":"title_done","title":"Thừa kế"}\n\n';
    final bytes = utf8.encode(text);
    // Split inside an event and inside a multi-byte character ("Đ").
    final cut1 = text.indexOf('Điều') + 1;
    final events = await parseSseJson(
      chunks([
        bytes.sublist(0, cut1),
        bytes.sublist(cut1, 60),
        bytes.sublist(60),
      ]),
    ).toList();

    expect(events, [
      {'type': 'chunk', 'text': 'Điều 1'},
      {'type': 'title_done', 'title': 'Thừa kế'},
    ]);
  });

  test(
    'accepts CRLF line endings and a last event without a blank line',
    () async {
      final events = await parseSseJson(
        chunks([
          utf8.encode('data: {"type":"chunk","text":"a"}\r\n\r\n'),
          utf8.encode('data: {"type":"chunk","text":"b"}'),
        ]),
      ).toList();

      expect(events.map((e) => e['text']), ['a', 'b']);
    },
  );
}
