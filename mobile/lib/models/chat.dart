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

  ChatSession copyWith({String? title, bool? isPinned}) => ChatSession(
    id: id,
    slug: slug,
    title: title ?? this.title,
    isPinned: isPinned ?? this.isPinned,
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
    this.documentId,
    this.page,
    this.url,
    this.site,
  });

  final int index;
  final String content;
  final String? documentTitle;
  final String? article;
  final String? clause;
  final String? point;
  // The source document, to open it at the quoted spot.
  final int? documentId;
  // 1-based page the chunk starts on; null for old or non-PDF documents.
  final int? page;
  // Set when the answer came from a web search (the legal document store
  // had nothing): the original page to open instead of a document.
  final String? url;
  final String? site;

  bool get isWeb => url != null && url!.isNotEmpty;

  factory Citation.fromJson(Map<String, dynamic> json) => Citation(
    index: (json['index'] as num?)?.toInt() ?? 0,
    content: json['content'] as String? ?? json['text'] as String? ?? '',
    documentTitle: json['document_title'] as String?,
    article: json['article'] as String?,
    clause: json['clause'] as String?,
    point: json['point'] as String?,
    documentId: (json['document_id'] as num?)?.toInt(),
    page: (json['page'] as num?)?.toInt(),
    url: json['url'] as String?,
    site: json['site'] as String?,
  );
}

// A booking the assistant filled in (step 9c); the client still books it.
class BookingDraft {
  const BookingDraft({
    required this.lawyerSlug,
    required this.lawyerName,
    required this.serviceId,
    required this.serviceName,
    required this.durationMinutes,
    required this.price,
    required this.instant,
    required this.problemDescription,
    this.startAt,
  });

  final String lawyerSlug;
  final String lawyerName;
  // Null on a draft saved without one: it can't fill the booking panel.
  final int? serviceId;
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
      serviceId: (json['serviceId'] as num?)?.toInt(),
      serviceName: json['serviceName'] as String? ?? '',
      durationMinutes: (json['durationMinutes'] as num?)?.toInt() ?? 0,
      price: (json['price'] as num?)?.toInt() ?? 0,
      instant: json['mode'] == 'instant',
      startAt: DateTime.tryParse(json['startAt'] as String? ?? ''),
      problemDescription: json['problemDescription'] as String? ?? '',
    );
  }
}

// A portal page a "staff_data" answer (a lawyer asking about their own
// data, staff-ai-assistant.md) points to, as the web's path — the app opens
// its own screen for it (lawyerAppRouteFor).
class ChatLink {
  const ChatLink({required this.label, required this.href});

  final String label;
  final String href;

  static List<ChatLink> listFromJson(Object? json) => [
    for (final link in json as List? ?? const [])
      if (link is Map<String, dynamic> &&
          link['label'] is String &&
          link['href'] is String)
        ChatLink(label: link['label'] as String, href: link['href'] as String),
  ];
}

// A file or image sent with a question (a reference to MinIO, not the
// file itself).
class ChatAttachment {
  const ChatAttachment({
    required this.objectKey,
    required this.fileName,
    required this.mimeType,
    required this.size,
    this.extractedText,
  });

  final String objectKey;
  final String fileName;
  final String mimeType;
  final int size;
  // Read when it was attached, sent back with the question so the AI
  // service doesn't read it again.
  final String? extractedText;

  bool get isImage => mimeType.startsWith('image/');

  factory ChatAttachment.fromJson(Map<String, dynamic> json) => ChatAttachment(
    objectKey: json['objectKey'] as String? ?? '',
    fileName: json['fileName'] as String? ?? '',
    mimeType: json['mimeType'] as String? ?? '',
    size: (json['size'] as num?)?.toInt() ?? 0,
    extractedText: json['extractedText'] as String?,
  );

  // Exactly the fields the backend's AttachmentDto accepts.
  Map<String, dynamic> toPayload() => {
    'objectKey': objectKey,
    'fileName': fileName,
    'mimeType': mimeType,
    'size': size,
    'extractedText': ?extractedText,
  };
}

List<ChatAttachment> attachmentsFromJson(Object? json) =>
    (json as List? ?? const [])
        .map((a) => ChatAttachment.fromJson(a as Map<String, dynamic>))
        .toList();

// A level of GET /thinking-levels (admin-managed: how long and deep the
// answer is).
class ThinkingLevel {
  const ThinkingLevel({
    required this.id,
    required this.labelVi,
    required this.labelEn,
    required this.targetWords,
    this.isDefault = false,
    this.isMostUsed = false,
  });

  final int id;
  final String labelVi;
  final String labelEn;
  final int targetWords;
  final bool isDefault;
  final bool isMostUsed;

  String label(String languageCode) => languageCode == 'en' ? labelEn : labelVi;

  factory ThinkingLevel.fromJson(Map<String, dynamic> json) => ThinkingLevel(
    id: (json['id'] as num).toInt(),
    labelVi: json['labelVi'] as String? ?? '',
    labelEn: json['labelEn'] as String? ?? json['labelVi'] as String? ?? '',
    targetWords: (json['targetWords'] as num?)?.toInt() ?? 0,
    isDefault: json['isDefault'] as bool? ?? false,
    isMostUsed: json['isMostUsed'] as bool? ?? false,
  );
}

enum ChatRole { user, assistant }

// The answer statuses that change what is shown under it (backend
// chat_messages.status).
abstract final class AnswerStatus {
  // The documents don't cover it: lawyers of the tagged area are suggested.
  static const noContext = 'no_context';
  // A question about lawyers: their cards follow the answer.
  static const lawyerInfo = 'lawyer_info';
  // A lawyer's question about their own data: "see details" cards follow.
  static const staffData = 'staff_data';
  static const error = 'error';
  // The AI asks back instead of answering: one message, any length, that
  // may hold several questions (shown as a normal message; the user's
  // reply is answered, never asked again).
  static const clarify = 'clarify';
}

// The user's own 👍/👎 on an answer (backend ChatMessageFeedback). The
// reason only goes with "down".
abstract final class FeedbackRating {
  static const up = 'up';
  static const down = 'down';
}

// The preset reasons under 👎, as the backend's FeedbackReasonCode.
const feedbackReasonCodes = [
  'wrong',
  'outdated',
  'incomplete',
  'off_topic',
  'hard_to_read',
  'other',
];

class MessageFeedback {
  const MessageFeedback({required this.rating, this.reasonCode, this.reason});

  final String rating;
  final String? reasonCode;
  final String? reason;

  static MessageFeedback? fromJson(Object? json) {
    if (json is! Map<String, dynamic>) return null;
    final rating = json['rating'] as String?;
    if (rating == null) return null;
    return MessageFeedback(
      rating: rating,
      reasonCode: json['reasonCode'] as String?,
      reason: json['reason'] as String?,
    );
  }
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
    this.links = const [],
    this.attachments = const [],
    this.language,
    this.feedback,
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
  // The pages a staff_data answer came from, in order.
  final List<ChatLink> links;
  // Files and images sent with a question.
  final List<ChatAttachment> attachments;
  // The language the AI answered in ("Vietnamese", "English"): the
  // "Sources" label follows it, not the app's language.
  final String? language;
  // The current user's 👍/👎, null when not rated.
  final MessageFeedback? feedback;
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
    List<ChatLink>? links,
    List<ChatAttachment>? attachments,
    String? Function()? language,
    MessageFeedback? Function()? feedback,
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
    links: links ?? this.links,
    attachments: attachments ?? this.attachments,
    language: language != null ? language() : this.language,
    feedback: feedback != null ? feedback() : this.feedback,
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
    links: ChatLink.listFromJson(json['links']),
    attachments: attachmentsFromJson(json['attachments']),
    language: json['language'] as String?,
    feedback: MessageFeedback.fromJson(json['feedback']),
  );
}

List<Citation> citationsFromJson(Object? json) => (json as List? ?? const [])
    .map((c) => Citation.fromJson(c as Map<String, dynamic>))
    .toList();

class ChatMessagesPage {
  const ChatMessagesPage({required this.messages, this.nextCursor});

  // Oldest first, as the backend sends them (it fetches the newest page
  // and reverses it, see ChatMessagesService.getSessionMessages);
  // nextCursor is the oldest message's id, for the page before it.
  final List<ChatMessage> messages;
  final String? nextCursor;
}
