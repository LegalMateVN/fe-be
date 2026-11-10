import 'dart:convert';

import 'package:dio/dio.dart';

import '../models/chat.dart';
import 'core/api_exception.dart';
import 'core/sse.dart';

// One event of POST .../messages/stream (see dispatchStreamEvent in
// frontend/services/chat.service.ts).
sealed class ChatStreamEvent {
  const ChatStreamEvent();

  static ChatStreamEvent? fromJson(Map<String, dynamic> json) =>
      switch (json['type']) {
        'status' => StreamStatus(json['text'] as String? ?? ''),
        'citations' => StreamCitations(citationsFromJson(json['citations'])),
        'chunk' => StreamChunk(json['text'] as String? ?? ''),
        'message_saved' => StreamSaved(
          messageId: json['messageId'] as String? ?? '',
          status: json['status'] as String?,
          practiceArea: json['practiceArea'] as String?,
          lawyers: [...(json['lawyers'] as List? ?? const []).cast<String>()],
          bookingDraft: BookingDraft.fromJson(json['bookingDraft']),
        ),
        'title_done' => StreamTitle(json['title'] as String? ?? ''),
        'error' => StreamError(json['message'] as String? ?? ''),
        _ => null,
      };
}

// Progress before the first chunk (reading an attachment).
class StreamStatus extends ChatStreamEvent {
  const StreamStatus(this.text);
  final String text;
}

class StreamCitations extends ChatStreamEvent {
  const StreamCitations(this.citations);
  final List<Citation> citations;
}

class StreamChunk extends ChatStreamEvent {
  const StreamChunk(this.text);
  final String text;
}

class StreamSaved extends ChatStreamEvent {
  const StreamSaved({
    required this.messageId,
    required this.lawyers,
    this.status,
    this.practiceArea,
    this.bookingDraft,
  });

  final String messageId;
  final String? status;
  final String? practiceArea;
  final List<String> lawyers;
  final BookingDraft? bookingDraft;
}

// The session's generated title, after its first answer.
class StreamTitle extends ChatStreamEvent {
  const StreamTitle(this.title);
  final String title;
}

class StreamError extends ChatStreamEvent {
  const StreamError(this.message);
  final String message;
}

// The AI assistant endpoints (signed-in users), as chat.service.ts.
class ChatService {
  ChatService(this._dio);

  final Dio _dio;

  // Pinned sessions and the latest unpinned ones.
  Future<ChatSessionsPage> sessions({String? cursor}) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/chats/sessions',
      queryParameters: {'cursor': ?cursor},
    );
    return ChatSessionsPage.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });

  Future<ChatSession> createSession() => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/chats/sessions',
      data: <String, dynamic>{},
    );
    return ChatSession.fromJson(response.data!['data'] as Map<String, dynamic>);
  });

  Future<void> deleteSession(int id) =>
      guardApi(() => _dio.delete<void>('/chats/sessions/$id'));

  // Newest first; pass the previous page's nextCursor for older ones.
  Future<ChatMessagesPage> messages(int sessionId, {String? cursor}) =>
      guardApi(() async {
        final response = await _dio.get<Map<String, dynamic>>(
          '/chats/sessions/$sessionId/messages',
          queryParameters: {'cursor': ?cursor},
        );
        final data = response.data!['data'] as Map<String, dynamic>;
        return ChatMessagesPage(
          messages: (data['messages'] as List? ?? const [])
              .map((m) => ChatMessage.fromJson(m as Map<String, dynamic>))
              .toList(),
          nextCursor: data['nextCursor'] as String?,
        );
      });

  // Sends the question and streams the answer. Cancelling `cancelToken`
  // stops reading (the backend still saves what it had).
  Stream<ChatStreamEvent> sendMessage(
    int sessionId,
    String content, {
    CancelToken? cancelToken,
  }) async* {
    final Response<ResponseBody> response;
    try {
      response = await _dio.post<ResponseBody>(
        '/chats/sessions/$sessionId/messages/stream',
        data: {'role': 'user', 'content': content},
        options: Options(
          responseType: ResponseType.stream,
          headers: {'Accept': 'text/event-stream'},
          // Long answers: the stream stays open while the AI writes.
          receiveTimeout: const Duration(minutes: 3),
        ),
        cancelToken: cancelToken,
      );
    } on DioException catch (error) {
      throw await _streamError(error);
    }
    try {
      await for (final json in parseSseJson(response.data!.stream)) {
        final event = ChatStreamEvent.fromJson(json);
        if (event != null) yield event;
      }
    } on DioException catch (error) {
      if (CancelToken.isCancel(error)) return;
      throw ApiException.fromDio(error);
    }
  }

  // A failed stream request's body is still a byte stream: read the
  // envelope out of it for the message.
  Future<ApiException> _streamError(DioException error) async {
    final body = error.response?.data;
    if (body is! ResponseBody) return ApiException.fromDio(error);
    try {
      final bytes = await body.stream.expand((chunk) => chunk).toList();
      final json = jsonDecode(utf8.decode(bytes));
      return ApiException.fromDio(
        DioException(
          requestOptions: error.requestOptions,
          response: Response(
            requestOptions: error.requestOptions,
            statusCode: error.response?.statusCode,
            data: json,
          ),
        ),
      );
    } on Object {
      return ApiException(statusCode: error.response?.statusCode);
    }
  }
}

// One article of the AI's corpus (GET /legal-topics, public): turned into
// a question the assistant can always answer.
class LegalTopic {
  const LegalTopic({required this.article, required this.articleTitle});

  final String article;
  final String articleTitle;

  // "Tội ..." articles define an offence, the rest a rule.
  bool get isOffence =>
      RegExp(r'^tội\s', caseSensitive: false).hasMatch(articleTitle);
}

extension LegalTopics on ChatService {
  // A new random set on every call.
  Future<List<LegalTopic>> legalTopics(int limit) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/legal-topics',
      queryParameters: {'limit': limit},
    );
    return [
      for (final json in response.data!['data'] as List)
        LegalTopic(
          article: (json as Map<String, dynamic>)['article'] as String? ?? '',
          articleTitle: json['articleTitle'] as String? ?? '',
        ),
    ];
  });
}
