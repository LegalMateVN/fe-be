import 'dart:async';
import 'dart:convert';

// Server-sent events from a response body: the JSON of each event's
// `data:` line, as sendMessageStream on the web reads them. A chunk may end
// mid-event or mid-character; both are carried over to the next one.
Stream<Map<String, dynamic>> parseSseJson(Stream<List<int>> body) async* {
  var buffer = '';
  await for (final text in body.cast<List<int>>().transform(utf8.decoder)) {
    buffer += text.replaceAll('\r\n', '\n');
    var separator = buffer.indexOf('\n\n');
    while (separator != -1) {
      final event = buffer.substring(0, separator);
      buffer = buffer.substring(separator + 2);
      final data = _dataOf(event);
      if (data != null) yield data;
      separator = buffer.indexOf('\n\n');
    }
  }
  final data = _dataOf(buffer);
  if (data != null) yield data;
}

Map<String, dynamic>? _dataOf(String event) {
  final lines = event
      .split('\n')
      .where((line) => line.startsWith('data:'))
      .map((line) => line.substring(5).trimLeft());
  if (lines.isEmpty) return null;
  final json = lines.join('\n').trim();
  if (json.isEmpty) return null;
  final decoded = jsonDecode(json);
  return decoded is Map<String, dynamic> ? decoded : null;
}
