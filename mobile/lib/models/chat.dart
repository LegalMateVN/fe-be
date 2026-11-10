// The AI assistant's shapes, as frontend/types/chat.ts.

class ChatSession {
  const ChatSession({
    required this.id,
    required this.slug,
    required this.title,
    this.isPinned = false,
  });

  final int id;
  final String slug;
  final String title;
  final bool isPinned;

  ChatSession copyWith({String? title}) => ChatSession(
    id: id,
    slug: slug,
    title: title ?? this.title,
    isPinned: isPinned,
  );

  factory ChatSession.fromJson(Map<String, dynamic> json) => ChatSession(
    id: (json['id'] as num).toInt(),
    slug: json['slug'] as String? ?? '',
    title: json['title'] as String? ?? '',
    isPinned: json['isPinned'] as bool? ?? false,
  );
}

class ChatSessionsPage {
  const ChatSessionsPage({
    required this.pinned,
    required this.recent,
    this.nextCursor,
  });

  final List<ChatSession> pinned;
  final List<ChatSession> recent;
  final String? nextCursor;

  factory ChatSessionsPage.fromJson(Map<String, dynamic> json) {
    List<ChatSession> list(Object? value) => (value as List? ?? const [])
        .map((s) => ChatSession.fromJson(s as Map<String, dynamic>))
        .toList();
    return ChatSessionsPage(
      pinned: list(json['pinned']),
      recent: list(json['recent']),
      nextCursor: json['nextCursor'] as String?,
    );
  }
}

// A source the answer quotes; the AI marks the spot with "[[index]]".
class Citation {
  const Citation({
    required this.index,
    required this.content,
    this.documentTitle,
    this.article,
    this.clause,
    this.point,
  });

  final int index;
  final String content;
  final String? documentTitle;
  final String? article;
  final String? clause;
  final String? point;

  factory Citation.fromJson(Map<String, dynamic> json) => Citation(
    index: (json['index'] as num?)?.toInt() ?? 0,
    content: json['content'] as String? ?? json['text'] as String? ?? '',
    documentTitle: json['document_title'] as String?,
    article: json['article'] as String?,
    clause: json['clause'] as String?,
    point: json['point'] as String?,
  );
}

// A booking the assistant filled in (step 9c); the client still books it.
class BookingDraft {
  const BookingDraft({
    required this.lawyerSlug,
    required this.lawyerName,
    required this.serviceName,
    required this.durationMinutes,
    required this.price,
    required this.instant,
    required this.problemDescription,
    this.startAt,
  });

  final String lawyerSlug;
  final String lawyerName;
  final String serviceName;
  final int durationMinutes;
  final int price;
  final bool instant;
  final DateTime? startAt;
  final String problemDescription;

  static BookingDraft? fromJson(Object? json) {
    if (json is! Map<String, dynamic>) return null;
    return BookingDraft(
      lawyerSlug: json['lawyerSlug'] as String? ?? '',
      lawyerName: json['lawyerName'] as String? ?? '',
      serviceName: json['serviceName'] as String? ?? '',
      durationMinutes: (json['durationMinutes'] as num?)?.toInt() ?? 0,
      price: (json['price'] as num?)?.toInt() ?? 0,
      instant: json['mode'] == 'instant',
      startAt: DateTime.tryParse(json['startAt'] as String? ?? ''),
      problemDescription: json['problemDescription'] as String? ?? '',
    );
  }
}

enum ChatRole { user, assistant }

// The answer statuses that change what is shown under it (backend
// chat_messages.status).
abstract final class AnswerStatus {
  // The documents don't cover it: lawyers of the tagged area are suggested.
  static const noContext = 'no_context';
  // A question about lawyers: their cards follow the answer.
  static const lawyerInfo = 'lawyer_info';
  static const error = 'error';
}

class ChatMessage {
  const ChatMessage({
    required this.id,
    required this.role,
    required this.content,
    this.createdAt,
    this.citations = const [],
    this.status,
    this.practiceArea,
    this.lawyers = const [],
    this.bookingDraft,
    this.pending = false,
    this.placeholder = false,
  });

  final String id;
  final ChatRole role;
  final String content;
  final DateTime? createdAt;
  final List<Citation> citations;
  final String? status;
  // Practice area slug the AI tagged the question with.
  final String? practiceArea;
  // Slugs of the lawyers a lawyer_info answer names, in order.
  final List<String> lawyers;
  final BookingDraft? bookingDraft;
  // An answer still streaming in.
  final bool pending;
  // `content` is a progress note ("Reading the attachment..."), not the
  // answer yet.
  final bool placeholder;

  bool get isUser => role == ChatRole.user;

  ChatMessage copyWith({
    String? id,
    String? content,
    List<Citation>? citations,
    String? Function()? status,
    String? Function()? practiceArea,
    List<String>? lawyers,
    BookingDraft? Function()? bookingDraft,
    bool? pending,
    bool? placeholder,
  }) => ChatMessage(
    id: id ?? this.id,
    role: role,
    content: content ?? this.content,
    createdAt: createdAt,
    citations: citations ?? this.citations,
    status: status != null ? status() : this.status,
    practiceArea: practiceArea != null ? practiceArea() : this.practiceArea,
    lawyers: lawyers ?? this.lawyers,
    bookingDraft: bookingDraft != null ? bookingDraft() : this.bookingDraft,
    pending: pending ?? this.pending,
    placeholder: placeholder ?? this.placeholder,
  );

  factory ChatMessage.fromJson(Map<String, dynamic> json) => ChatMessage(
    id: '${json['_id'] ?? json['id']}',
    role: json['role'] == 'user' ? ChatRole.user : ChatRole.assistant,
    content: json['content'] as String? ?? '',
    createdAt: DateTime.tryParse(json['createdAt'] as String? ?? ''),
    citations: citationsFromJson(json['citations']),
    status: json['status'] as String?,
    practiceArea: json['practiceArea'] as String?,
    lawyers: [...(json['lawyers'] as List? ?? const []).cast<String>()],
    bookingDraft: BookingDraft.fromJson(json['bookingDraft']),
  );
}

List<Citation> citationsFromJson(Object? json) => (json as List? ?? const [])
    .map((c) => Citation.fromJson(c as Map<String, dynamic>))
    .toList();

class ChatMessagesPage {
  const ChatMessagesPage({required this.messages, this.nextCursor});

  // Newest first, as the backend sends them.
  final List<ChatMessage> messages;
  final String? nextCursor;
}
