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

  Future<List<ChatThread>> inbox() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>('/conversations');
    return [
      for (final json in response.data!['data'] as List? ?? const [])
        ChatThread.fromJson(json as Map<String, dynamic>),
    ];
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
    String clientMessageId,
  ) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/conversations/${Uri.encodeComponent(slug)}/messages',
      data: {'content': content, 'clientMessageId': clientMessageId},
    );
    return _message(response.data!);
  });

  // The upload and the message are one request, so there is never a file
  // attached to nothing (§3.2). The backend checks the files' bytes.
  Future<ConversationMessage> sendFiles(
    String slug,
    List<OutgoingFile> files,
    String caption,
    String clientMessageId,
  ) => guardApi(() async {
    final form = FormData()
      ..fields.add(MapEntry('caption', caption))
      ..fields.add(MapEntry('clientMessageId', clientMessageId));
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
