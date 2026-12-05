import 'dart:convert';
import 'dart:typed_data';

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
        'attachments' => StreamAttachments(
          attachmentsFromJson(json['attachments']),
        ),
        'chunk' => StreamChunk(json['text'] as String? ?? ''),
        'message_saved' => StreamSaved(
          messageId: json['messageId'] as String? ?? '',
          status: json['status'] as String?,
          language: json['language'] as String?,
          practiceArea: json['practiceArea'] as String?,
          lawyers: [...(json['lawyers'] as List? ?? const []).cast<String>()],
          bookingDraft: BookingDraft.fromJson(json['bookingDraft']),
          links: ChatLink.listFromJson(json['links']),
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

// The attachments as finally stored: their objectKey moved out of staging,
// so the question's copies must be replaced.
class StreamAttachments extends ChatStreamEvent {
  const StreamAttachments(this.attachments);
  final List<ChatAttachment> attachments;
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
    this.language,
    this.practiceArea,
    this.bookingDraft,
    this.links = const [],
  });

  final String messageId;
  final String? status;
  final String? language;
  final String? practiceArea;
  final List<String> lawyers;
  final BookingDraft? bookingDraft;
  final List<ChatLink> links;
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

// A file downloaded through the API, with the name to save it under.
class DownloadedFile {
  const DownloadedFile({required this.bytes, required this.fileName});

  final List<int> bytes;
  final String fileName;
}

// The file name in a Content-Disposition header: the RFC 5987
// `filename*=UTF-8''...` the backend sends, or a plain `filename="..."`.
String? fileNameFromDisposition(String? header) {
  if (header == null) return null;
  final encoded = RegExp(
    r"filename\*=UTF-8''([^;]+)",
    caseSensitive: false,
  ).firstMatch(header);
  if (encoded != null) return Uri.decodeComponent(encoded.group(1)!.trim());
  final plain = RegExp(r'filename="([^"]+)"').firstMatch(header);
  return plain == null ? null : Uri.decodeComponent(plain.group(1)!);
}

// What POST /chats/attachments answers: the attachment, and whether
// reading it worked (an unreadable file can still be sent).
class UploadedAttachment {
  const UploadedAttachment({required this.attachment, this.readError});

  final ChatAttachment attachment;
  final String? readError;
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

// The AI assistant endpoints, as frontend/services/chat.service.ts (and
// thinking-level, legal-topic, document for the source viewer).
class ChatService {
  ChatService(this._dio);

  final Dio _dio;

  // Pinned sessions and a page of the latest unpinned ones; pass the
  // previous page's nextCursor for older unpinned ones.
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

  Future<ChatSession> renameSession(int id, String title) =>
      _patchSession(id, {'title': title});

  Future<ChatSession> pinSession(int id, {required bool pinned}) =>
      _patchSession(id, {'isPinned': pinned});

  Future<ChatSession> _patchSession(int id, Map<String, dynamic> body) =>
      guardApi(() async {
        final response = await _dio.patch<Map<String, dynamic>>(
          '/chats/sessions/$id',
          data: body,
        );
        return ChatSession.fromJson(
          response.data!['data'] as Map<String, dynamic>,
        );
      });

  // Places the session between two neighbours of its list (null = the
  // list's end).
  Future<void> reorderSession(
    int id, {
    required int? previousId,
    required int? nextId,
  }) => guardApi(
    () => _dio.patch<void>(
      '/chats/sessions/$id/reorder',
      data: {'prevSessionId': previousId, 'nextSessionId': nextId},
    ),
  );

  Future<void> deleteSession(int id) =>
      guardApi(() => _dio.delete<void>('/chats/sessions/$id'));

  // The newest page, oldest first; pass the previous page's nextCursor for
  // the page before it.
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

  // Enabled levels only, as the composer's picker shows them.
  Future<List<ThinkingLevel>> thinkingLevels() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>('/thinking-levels');
    return [
      for (final json in response.data!['data'] as List)
        ThinkingLevel.fromJson(json as Map<String, dynamic>),
    ];
  });

  // Uploads and reads a file as soon as it is attached (no session needed
  // yet). The backend checks the type (PDF, DOCX, TXT, JPG, PNG, WEBP, GIF)
  // and the size (10 MB).
  Future<UploadedAttachment> uploadAttachment({
    required Uint8List bytes,
    required String fileName,
    required String mimeType,
    CancelToken? cancelToken,
    void Function(double progress)? onProgress,
  }) => guardApi(() async {
    final form = FormData.fromMap({
      'file': MultipartFile.fromBytes(
        bytes,
        filename: fileName,
        contentType: DioMediaType.parse(mimeType),
      ),
    });
    final response = await _dio.post<Map<String, dynamic>>(
      '/chats/attachments',
      data: form,
      cancelToken: cancelToken,
      onSendProgress: onProgress == null
          ? null
          : (sent, total) => onProgress(total > 0 ? sent / total : 0),
    );
    final data = response.data!['data'] as Map<String, dynamic>;
    return UploadedAttachment(
      attachment: ChatAttachment.fromJson(data),
      readError: data['error'] as String?,
    );
  });

  // An attachment already sent, downloaded through the API: the web's
  // view-url link points at BACKEND_PUBLIC_URL, which a phone cannot reach
  // while the backend runs on localhost. Only the sender's own files; a
  // DOCX comes back as a PDF, as raw-file serves it.
  Future<({Uint8List bytes, String? contentType})> _attachment(
    String objectKey,
  ) => guardApi(() async {
    final response = await _dio.get<List<int>>(
      '/chats/attachments/content',
      queryParameters: {'objectKey': objectKey},
      options: Options(responseType: ResponseType.bytes),
    );
    return (
      bytes: Uint8List.fromList(response.data!),
      contentType: response.headers.value('content-type'),
    );
  });

  // An image's bytes, for its thumbnail and the full-screen view.
  Future<Uint8List> attachmentBytes(String objectKey) async =>
      (await _attachment(objectKey)).bytes;

  // 👍/👎 on an answer; rating null clears it. Returns what is now stored.
  Future<MessageFeedback?> setFeedback(
    String messageId,
    MessageFeedback? feedback,
  ) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/chats/messages/$messageId/feedback',
      data: {
        'rating': feedback?.rating,
        'reasonCode': feedback?.reasonCode,
        'reason': feedback?.reason,
      },
    );
    return MessageFeedback.fromJson(response.data!['data']);
  });

  // The answer as a .docx, downloaded through the API (not the web's
  // public link, which a phone cannot reach while the backend runs on
  // localhost), named after the conversation as the backend names it.
  Future<DownloadedFile> exportAnswer(int sessionId, String messageId) =>
      guardApi(() async {
        final response = await _dio.get<List<int>>(
          '/chats/sessions/$sessionId/messages/$messageId/export',
          options: Options(responseType: ResponseType.bytes),
        );
        return DownloadedFile(
          bytes: response.data!,
          fileName:
              fileNameFromDisposition(
                response.headers.value('content-disposition'),
              ) ??
              'LegalMateVN.docx',
        );
      });

  // The answer's tables as an .xlsx, one sheet each (the "Xuất Excel"
  // button), named after the conversation as the backend names it.
  Future<DownloadedFile> exportAnswerExcel(int sessionId, String messageId) =>
      guardApi(() async {
        final response = await _dio.get<List<int>>(
          '/chats/sessions/$sessionId/messages/$messageId/export/xlsx',
          options: Options(responseType: ResponseType.bytes),
        );
        return DownloadedFile(
          bytes: response.data!,
          fileName:
              fileNameFromDisposition(
                response.headers.value('content-disposition'),
              ) ??
              'LegalMateVN.xlsx',
        );
      });

  // The same Word file as a PDF (converted by the backend), shown in the
  // app's own PDF viewer: an Android phone often has no app that opens
  // .docx, so "view" can't hand the Word file to the system.
  Future<Uint8List> exportAnswerPdf(int sessionId, String messageId) =>
      guardApi(() async {
        final response = await _dio.get<List<int>>(
          '/chats/sessions/$sessionId/messages/$messageId/export/pdf',
          options: Options(responseType: ResponseType.bytes),
        );
        return Uint8List.fromList(response.data!);
      });

  // A file attachment, named for the phone's viewer: Quick Look picks it
  // by the extension, so a DOCX served as a PDF is named .pdf.
  Future<DownloadedFile> attachmentContent(ChatAttachment attachment) async {
    final file = await _attachment(attachment.objectKey);
    final name = attachment.fileName;
    final isPdf = file.contentType?.startsWith('application/pdf') ?? false;
    return DownloadedFile(
      bytes: file.bytes,
      fileName: isPdf && !name.toLowerCase().endsWith('.pdf')
          ? '${name.replaceFirst(RegExp(r'\.[^.]*$'), '')}.pdf'
          : name,
    );
  }

  // The quoted document as a PDF (DOCX/TXT converted by the backend), for
  // the source viewer.
  Future<Uint8List> documentPdf(int documentId) => guardApi(() async {
    final response = await _dio.get<List<int>>(
      '/documents/$documentId/display-content',
      options: Options(responseType: ResponseType.bytes),
    );
    return Uint8List.fromList(response.data!);
  });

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

  // Sends the question and streams the answer. Cancelling `cancelToken`
  // stops reading (the backend still saves what it had).
  Stream<ChatStreamEvent> sendMessage(
    int sessionId,
    String content, {
    int? thinkingLevelId,
    List<ChatAttachment> attachments = const [],
    CancelToken? cancelToken,
  }) async* {
    final Response<ResponseBody> response;
    try {
      response = await _dio.post<ResponseBody>(
        '/chats/sessions/$sessionId/messages/stream',
        data: {
          'role': 'user',
          'content': content,
          'thinkingLevelId': ?thinkingLevelId,
          if (attachments.isNotEmpty)
            'attachments': [for (final a in attachments) a.toPayload()],
        },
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
