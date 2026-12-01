import 'package:dio/dio.dart';

import '../models/conversation.dart';
import 'core/api_exception.dart';

// A file picked for a message: its name and bytes.
typedef OutgoingFile = ({String name, List<int> bytes});

// The client-lawyer chat (frontend/services/conversation.service.ts).
class ConversationService {
  ConversationService(this._dio);

  final Dio _dio;

  // What the room asks for at a time; the API allows up to 100.
  static const pageSize = 50;

  // Threads per inbox page, as the web's thread column; the API allows 50.
  static const inboxPageSize = 20;

  // The inbox a page at a time, newest spoken first (the web's
  // getConversationPage). No cursor: the first page. `q` filters by the
  // other side's name on the server, accents and case aside, so it finds
  // threads not loaded yet.
  Future<ChatThreadPage> threads({
    String? cursor,
    String? q,
    int limit = inboxPageSize,
  }) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/conversations/threads',
      queryParameters: {'limit': limit, 'cursor': ?cursor, 'q': ?q},
    );
    return ChatThreadPage.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });

  Future<int> unreadCount() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/conversations/unread-count',
    );
    final data = response.data!['data'] as Map<String, dynamic>?;
    return (data?['count'] as num?)?.toInt() ?? 0;
  });

  Future<ChatRoom> room(String slug) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/conversations/${Uri.encodeComponent(slug)}',
    );
    return ChatRoom.fromJson(response.data!['data'] as Map<String, dynamic>);
  });

  // Newest first; `before` continues upwards from the oldest one shown.
  Future<MessagePage> messages(
    String slug, {
    String? before,
    int limit = pageSize,
  }) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/conversations/${Uri.encodeComponent(slug)}/messages',
      queryParameters: {'limit': limit, 'before': ?before},
    );
    return MessagePage.fromJson(response.data!['data'] as Map<String, dynamic>);
  });

  // Marks the other side's messages read and records that we turned up:
  // the event the no-show check relies on (phase2-data-model.md §7).
  Future<void> open(String slug) => guardApi(() async {
    await _dio.post<void>('/conversations/${Uri.encodeComponent(slug)}/open');
  });

  // `clientMessageId` is made once per message, so sending it again after
  // a lost answer cannot store it twice.
  Future<ConversationMessage> send(
    String slug,
    String content,
    String clientMessageId, {
    String? replyToId,
  }) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/conversations/${Uri.encodeComponent(slug)}/messages',
      data: {
        'content': content,
        'clientMessageId': clientMessageId,
        'replyToId': ?replyToId,
      },
    );
    return _message(response.data!);
  });

  // The upload and the message are one request, so there is never a file
  // attached to nothing (§3.2). The backend checks the files' bytes.
  Future<ConversationMessage> sendFiles(
    String slug,
    List<OutgoingFile> files,
    String caption,
    String clientMessageId, {
    String? replyToId,
  }) => guardApi(() async {
    final form = FormData()
      ..fields.add(MapEntry('caption', caption))
      ..fields.add(MapEntry('clientMessageId', clientMessageId));
    if (replyToId != null) form.fields.add(MapEntry('replyToId', replyToId));
    for (final file in files) {
      form.files.add(
        MapEntry(
          'files',
          MultipartFile.fromBytes(
            file.bytes,
            filename: file.name,
            contentType: DioMediaType.parse(messageFileMimeType(file.name)),
          ),
        ),
      );
    }
    final response = await _dio.post<Map<String, dynamic>>(
      '/conversations/${Uri.encodeComponent(slug)}/messages/file',
      data: form,
    );
    return _message(response.data!);
  });

  // A recorded voice clip (M4A from the phone's recorder), how long it
  // plays and how loud it was along the way, uploaded and sent in one request like a file.
  Future<ConversationMessage> sendVoice(
    String slug,
    List<int> bytes,
    int durationMs,
    String clientMessageId, {
    String? replyToId,
    List<int> waveform = const [],
  }) => guardApi(() async {
    final form = FormData()
      ..fields.add(MapEntry('durationMs', '${durationMs < 1 ? 1 : durationMs}'))
      ..fields.add(MapEntry('clientMessageId', clientMessageId));
    // Multipart has no arrays: the levels go comma-separated.
    if (waveform.isNotEmpty) {
      form.fields.add(MapEntry('waveform', waveform.join(',')));
    }
    if (replyToId != null) form.fields.add(MapEntry('replyToId', replyToId));
    form.files.add(
      MapEntry(
        'file',
        MultipartFile.fromBytes(
          bytes,
          filename: 'voice.m4a',
          contentType: DioMediaType.parse('audio/mp4'),
        ),
      ),
    );
    final response = await _dio.post<Map<String, dynamic>>(
      '/conversations/${Uri.encodeComponent(slug)}/messages/voice',
      data: form,
    );
    return _message(response.data!);
  });

  // One reaction per person and message: another replaces it, null takes
  // it off.
  Future<ConversationMessage> react(
    String slug,
    String messageId,
    String? emoji,
  ) => guardApi(() async {
    final path =
        '/conversations/${Uri.encodeComponent(slug)}/messages/${Uri.encodeComponent(messageId)}/reaction';
    final response = emoji == null
        ? await _dio.delete<Map<String, dynamic>>(path)
        : await _dio.put<Map<String, dynamic>>(path, data: {'emoji': emoji});
    return _message(response.data!);
  });

  // Unsends my own message (within 24 hours); it stays on record for an
  // admin reading a dispute.
  Future<ConversationMessage> recall(
    String slug,
    String messageId,
  ) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/conversations/${Uri.encodeComponent(slug)}/messages/${Uri.encodeComponent(messageId)}/recall',
    );
    return _message(response.data!);
  });

  // What changed in the thread after `since`, for a room scrolled up past
  // the newest page.
  Future<List<ConversationMessage>> changes(String slug, DateTime since) =>
      guardApi(() async {
        final response = await _dio.get<Map<String, dynamic>>(
          '/conversations/${Uri.encodeComponent(slug)}/messages/changes',
          queryParameters: {
            'since': since.toUtc().toIso8601String(),
            'limit': 100,
          },
        );
        final data = response.data!['data'] as Map<String, dynamic>;
        return [
          for (final json in data['messages'] as List? ?? const [])
            ConversationMessage.fromJson(json as Map<String, dynamic>),
        ];
      });

  ConversationMessage _message(Map<String, dynamic> body) =>
      ConversationMessage.fromJson(body['data'] as Map<String, dynamic>);
}

// What a message may carry (ConsultationAttachmentService): PDF and
// JPEG/PNG/WEBP pictures, judged by the backend from their bytes; the
// extension only labels the upload and keeps the picker tidy.
const messageFileExtensions = ['pdf', 'jpg', 'jpeg', 'png', 'webp'];

String messageFileMimeType(String fileName) =>
    switch (fileName.split('.').last.toLowerCase()) {
      'pdf' => 'application/pdf',
      'png' => 'image/png',
      'webp' => 'image/webp',
      'jpg' || 'jpeg' => 'image/jpeg',
      _ => 'application/octet-stream',
    };
