import 'call.dart';

// The chat between a client and a lawyer (frontend/types/conversation.ts,
// phase2-data-model.md §3.2). A pair keeps one conversation across every
// consultation they have together; sending is only open while one is in
// progress.

// Why the composer is closed (ChatRoom.blockedReason).
enum SendBlockedReason {
  noActiveConsultation('no_active_consultation'),
  // The room closed (the end time plus a few minutes) and the outcome is
  // still to come (phase2-data-model.md §4, "Kết thúc").
  consultationEnded('consultation_ended'),
  recipientDeleted('recipient_deleted'),
  recipientInactive('recipient_inactive');

  const SendBlockedReason(this.value);

  final String value;

  // The backend sends null when the room is open; anything unknown reads
  // as "no consultation", the web's fallback.
  static SendBlockedReason? parse(Object? value) => value == null
      ? null
      : values.firstWhere(
          (reason) => reason.value == value,
          orElse: () => noActiveConsultation,
        );
}

// The person on the other side. `name` is null on a deleted account.
class ChatParty {
  const ChatParty({
    required this.name,
    required this.avatarUrl,
    required this.isDeleted,
    required this.isActive,
  });

  final String? name;
  final String? avatarUrl;
  final bool isDeleted;
  final bool isActive;

  factory ChatParty.fromJson(Map<String, dynamic>? json) => ChatParty(
    name: json?['name'] as String?,
    avatarUrl: json?['avatarUrl'] as String?,
    isDeleted: json?['isDeleted'] as bool? ?? false,
    isActive: json?['isActive'] as bool? ?? true,
  );
}

// One file of a message. `url` is a short-lived link on the backend's own
// domain, minted when the thread was read.
class MessageAttachment {
  const MessageAttachment({
    required this.fileName,
    required this.mimeType,
    required this.size,
    required this.url,
    this.durationMs,
    this.waveform,
  });

  final String fileName;
  final String mimeType;
  final int size;
  final String url;
  // A voice clip's length; null on any other file.
  final int? durationMs;
  // A voice clip's loudness along its length (0–100 each); null on other
  // files and on clips sent before waveforms were kept.
  final List<int>? waveform;

  bool get isImage => mimeType.startsWith('image/');
  bool get isAudio => mimeType.startsWith('audio/');
  bool get isPdf => mimeType == 'application/pdf';

  factory MessageAttachment.fromJson(Map<String, dynamic> json) =>
      MessageAttachment(
        fileName: json['fileName'] as String? ?? '',
        mimeType: json['mimeType'] as String? ?? '',
        size: (json['size'] as num?)?.toInt() ?? 0,
        url: json['url'] as String? ?? '',
        durationMs: (json['durationMs'] as num?)?.toInt(),
        waveform: (json['waveform'] as List<dynamic>?)
            ?.map((level) => (level as num).toInt().clamp(0, 100))
            .toList(),
      );
}

// The reactions a message can get (MESSAGE_REACTIONS on the backend).
const messageReactions = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

class MessageReaction {
  const MessageReaction({required this.emoji, required this.mine});

  final String emoji;
  final bool mine;

  factory MessageReaction.fromJson(Map<String, dynamic> json) =>
      MessageReaction(
        emoji: json['emoji'] as String? ?? '',
        mine: json['mine'] as bool? ?? false,
      );

  @override
  bool operator ==(Object other) =>
      other is MessageReaction && other.emoji == emoji && other.mine == mine;

  @override
  int get hashCode => Object.hash(emoji, mine);
}

// The message a reply quotes. `excerpt` is empty when the original was
// recalled or only carried files.
class MessageReplyTo {
  const MessageReplyTo({
    required this.messageId,
    required this.mine,
    required this.excerpt,
    required this.hasAttachments,
    required this.type,
    required this.recalled,
  });

  final String messageId;
  final bool mine;
  final String excerpt;
  final bool hasAttachments;
  final MessageType type;
  final bool recalled;

  factory MessageReplyTo.fromJson(Map<String, dynamic> json) => MessageReplyTo(
    messageId: json['messageId'] as String? ?? '',
    mine: json['mine'] as bool? ?? false,
    excerpt: json['excerpt'] as String? ?? '',
    hasAttachments: json['hasAttachments'] as bool? ?? false,
    type: MessageType.parse(json['type']),
    recalled: json['recalled'] as bool? ?? false,
  );
}

enum MessageType {
  text,
  file,
  voice,
  system,
  // A call, written into the thread by the backend when it closes.
  call;

  static MessageType parse(Object? value) =>
      values.firstWhere((type) => type.name == value, orElse: () => text);
}

// How a call in the thread ended (phase2-data-model.md §4, "Cuộc gọi
// trong luồng tin"). Each side words it for itself: "missed" is "No
// answer" to the one who called.
enum CallOutcome {
  answered,
  missed,
  declined;

  static CallOutcome parse(Object? value) => values.firstWhere(
    (outcome) => outcome.name == value,
    orElse: () => missed,
  );
}

// What a call message carries; `mine` on the message says who called.
class MessageCall {
  const MessageCall({required this.outcome, required this.durationSeconds});

  final CallOutcome outcome;
  // How long they talked; 0 unless answered.
  final int durationSeconds;

  factory MessageCall.fromJson(Map<String, dynamic> json) => MessageCall(
    outcome: CallOutcome.parse(json['outcome']),
    durationSeconds: (json['durationSeconds'] as num?)?.toInt() ?? 0,
  );
}

// What a file message stored before captions existed carried as its
// content: the generated "2 tệp đính kèm" / "2 files" line, or the file's
// own name. Beside the files themselves it is noise (the web's captionOf).
final _generatedFileCaption = RegExp(r'^\d+ (tệp đính kèm|files)$');

// One message of a conversation. The backend says whose it is (`mine`),
// so the app needs no account ids.
class ConversationMessage {
  const ConversationMessage({
    required this.id,
    required this.type,
    required this.content,
    required this.attachments,
    required this.mine,
    required this.createdAt,
    this.consultationSlug,
    this.readAt,
    this.replyTo,
    this.reactions = const [],
    this.recalled = false,
    this.changedAt,
    this.call,
  });

  final String id;
  final MessageType type;
  final String content;
  final List<MessageAttachment> attachments;
  final bool mine;
  final String? consultationSlug;
  final DateTime? readAt;
  final DateTime createdAt;
  final MessageReplyTo? replyTo;
  final List<MessageReaction> reactions;
  // The sender took it back: content and files are withheld.
  final bool recalled;
  // When what we see of it last changed (sent, read, reacted, recalled).
  final DateTime? changedAt;
  // Only on a call.
  final MessageCall? call;

  MessageReaction? get myReaction =>
      reactions.where((reaction) => reaction.mine).firstOrNull;

  // Whether what the reader sees of it differs from `other` (the same
  // message read again): every read mints new file links, so an otherwise
  // unchanged message keeps the object on screen.
  bool looksLike(ConversationMessage other) =>
      readAt == other.readAt &&
      recalled == other.recalled &&
      changedAt == other.changedAt &&
      _sameReactions(reactions, other.reactions);

  static bool _sameReactions(List<MessageReaction> a, List<MessageReaction> b) {
    if (a.length != b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return false;
    }
    return true;
  }

  // The same message with the file links of `previous` when its files are
  // the same, so pictures already on screen do not reload.
  ConversationMessage keepingFilesOf(ConversationMessage previous) {
    final same =
        attachments.length == previous.attachments.length &&
        [
          for (var i = 0; i < attachments.length; i++)
            attachments[i].fileName == previous.attachments[i].fileName,
        ].every((ok) => ok);
    if (!same) return this;
    return ConversationMessage(
      id: id,
      type: type,
      content: content,
      attachments: previous.attachments,
      mine: mine,
      createdAt: createdAt,
      consultationSlug: consultationSlug,
      readAt: readAt,
      replyTo: replyTo,
      reactions: reactions,
      recalled: recalled,
      changedAt: changedAt,
      call: call,
    );
  }

  // The text to show beside the files (all of it for a text message).
  String get caption {
    if (attachments.isEmpty) return content;
    if (attachments.length == 1 && content == attachments.first.fileName) {
      return '';
    }
    return _generatedFileCaption.hasMatch(content) ? '' : content;
  }

  factory ConversationMessage.fromJson(Map<String, dynamic> json) =>
      ConversationMessage(
        id: json['id'] as String,
        type: MessageType.parse(json['type']),
        content: json['content'] as String? ?? '',
        attachments: [
          for (final file in json['attachments'] as List? ?? const [])
            MessageAttachment.fromJson(file as Map<String, dynamic>),
        ],
        mine: json['mine'] as bool? ?? false,
        consultationSlug: json['consultationSlug'] as String?,
        readAt: DateTime.tryParse(json['readAt'] as String? ?? ''),
        createdAt: DateTime.parse(json['createdAt'] as String),
        replyTo: json['replyTo'] is Map<String, dynamic>
            ? MessageReplyTo.fromJson(json['replyTo'] as Map<String, dynamic>)
            : null,
        reactions: [
          for (final reaction in json['reactions'] as List? ?? const [])
            MessageReaction.fromJson(reaction as Map<String, dynamic>),
        ],
        recalled: json['recalled'] as bool? ?? false,
        changedAt: DateTime.tryParse(json['changedAt'] as String? ?? ''),
        call: json['call'] is Map<String, dynamic>
            ? MessageCall.fromJson(json['call'] as Map<String, dynamic>)
            : null,
      );
}

// The consultation in progress in a room (or about to start: the room
// opens a few minutes ahead, `hasStarted` false until then).
class RoomConsultation {
  const RoomConsultation({
    required this.slug,
    required this.serviceName,
    required this.startAt,
    required this.endAt,
    required this.hasStarted,
    this.closesAt,
  });

  final String slug;
  final String serviceName;
  final DateTime startAt;
  final DateTime endAt;
  // When the room closes: the end time plus a few minutes of grace.
  // Between the two the room counts down; at it messages and calls stop.
  // Null from a backend that predates it, which then closes it unseen.
  final DateTime? closesAt;
  final bool hasStarted;

  factory RoomConsultation.fromJson(Map<String, dynamic> json) =>
      RoomConsultation(
        slug: json['slug'] as String,
        serviceName: json['serviceName'] as String? ?? '',
        startAt: DateTime.parse(json['startAt'] as String),
        endAt: DateTime.parse(json['endAt'] as String),
        closesAt: switch (json['closesAt']) {
          final String at => DateTime.parse(at),
          _ => null,
        },
        hasStarted: json['hasStarted'] as bool? ?? true,
      );
}

// The consultation whose room closed waiting for its outcome, when that is
// why the composer is closed (SendBlockedReason.consultationEnded).
class EndedConsultation {
  const EndedConsultation({required this.slug, required this.serviceName});

  final String slug;
  final String serviceName;

  static EndedConsultation? maybe(Object? json) => json is Map<String, dynamic>
      ? EndedConsultation(
          slug: json['slug'] as String,
          serviceName: json['serviceName'] as String? ?? '',
        )
      : null;
}

// GET /conversations/:slug: who, what is in progress, whether we may send
// and call, and the call the room has right now.
class ChatRoom {
  const ChatRoom({
    required this.conversationSlug,
    required this.otherParty,
    required this.canSend,
    required this.roomOpensBeforeMinutes,
    required this.unreadCount,
    this.activeConsultation,
    this.endedConsultation,
    this.blockedReason,
    this.canCall = false,
    this.callBlockedReason,
    this.activeCall,
  });

  final String conversationSlug;
  final ChatParty otherParty;
  final RoomConsultation? activeConsultation;
  final EndedConsultation? endedConsultation;
  final bool canSend;
  final SendBlockedReason? blockedReason;
  final int roomOpensBeforeMinutes;
  final int unreadCount;
  final bool canCall;
  final CallBlockedReason? callBlockedReason;
  final ActiveCall? activeCall;

  factory ChatRoom.fromJson(Map<String, dynamic> json) {
    final consultation = json['activeConsultation'] as Map<String, dynamic>?;
    return ChatRoom(
      conversationSlug: json['conversationSlug'] as String,
      otherParty: ChatParty.fromJson(
        json['otherParty'] as Map<String, dynamic>?,
      ),
      activeConsultation: consultation == null
          ? null
          : RoomConsultation.fromJson(consultation),
      endedConsultation: EndedConsultation.maybe(json['endedConsultation']),
      canSend: json['canSend'] as bool? ?? false,
      blockedReason: SendBlockedReason.parse(json['blockedReason']),
      roomOpensBeforeMinutes:
          (json['roomOpensBeforeMinutes'] as num?)?.toInt() ?? 0,
      unreadCount: (json['unreadCount'] as num?)?.toInt() ?? 0,
      canCall: json['canCall'] as bool? ?? false,
      callBlockedReason: CallBlockedReason.parse(json['callBlockedReason']),
      activeCall: ActiveCall.maybe(json['activeCall']),
    );
  }
}

class ThreadPreview {
  const ThreadPreview({
    required this.content,
    required this.mine,
    required this.createdAt,
  });

  final String content;
  final bool mine;
  final DateTime createdAt;

  factory ThreadPreview.fromJson(Map<String, dynamic> json) => ThreadPreview(
    content: json['content'] as String? ?? '',
    mine: json['mine'] as bool? ?? false,
    createdAt: DateTime.parse(json['createdAt'] as String),
  );
}

// One row of the inbox (GET /conversations), newest spoken first.
class ChatThread {
  const ChatThread({
    required this.conversationSlug,
    required this.otherParty,
    required this.unreadCount,
    this.lastMessage,
  });

  final String conversationSlug;
  final ChatParty otherParty;
  final ThreadPreview? lastMessage;
  final int unreadCount;

  factory ChatThread.fromJson(Map<String, dynamic> json) {
    final last = json['lastMessage'] as Map<String, dynamic>?;
    return ChatThread(
      conversationSlug: json['conversationSlug'] as String,
      otherParty: ChatParty.fromJson(
        json['otherParty'] as Map<String, dynamic>?,
      ),
      lastMessage: last == null ? null : ThreadPreview.fromJson(last),
      unreadCount: (json['unreadCount'] as num?)?.toInt() ?? 0,
    );
  }
}

// A page of GET /conversations/threads, newest spoken first. Pass
// `nextCursor` as `cursor` for the next page; null after the last one.
class ChatThreadPage {
  const ChatThreadPage({required this.threads, this.nextCursor});

  final List<ChatThread> threads;
  final String? nextCursor;

  factory ChatThreadPage.fromJson(Map<String, dynamic> json) => ChatThreadPage(
    threads: [
      for (final thread in json['threads'] as List? ?? const [])
        ChatThread.fromJson(thread as Map<String, dynamic>),
    ],
    nextCursor: json['nextCursor'] as String?,
  );
}

// A page of GET /conversations/:slug/messages, newest first as the API
// returns it. Pass `nextBefore` as `before` for the page above; null at
// the start of the thread.
class MessagePage {
  const MessagePage({required this.messages, this.nextBefore});

  final List<ConversationMessage> messages;
  final String? nextBefore;

  factory MessagePage.fromJson(Map<String, dynamic> json) => MessagePage(
    messages: [
      for (final message in json['messages'] as List? ?? const [])
        ConversationMessage.fromJson(message as Map<String, dynamic>),
    ],
    nextBefore: json['nextBefore'] as String?,
  );
}

// What POST /realtime/devices answers: whether Agora carries hints, and
// how often to poll and heartbeat (frontend/types/conversation.ts).
class RealtimeSession {
  const RealtimeSession({
    required this.realtimeEnabled,
    required this.pollInterval,
    required this.heartbeatInterval,
  });

  // Used until the backend has answered (and when it can't be reached):
  // the backend's own defaults.
  static const fallback = RealtimeSession(
    realtimeEnabled: false,
    pollInterval: Duration(seconds: 15),
    heartbeatInterval: Duration(seconds: 60),
  );

  final bool realtimeEnabled;
  final Duration pollInterval;
  final Duration heartbeatInterval;

  factory RealtimeSession.fromJson(Map<String, dynamic> json) =>
      RealtimeSession(
        realtimeEnabled: json['realtimeEnabled'] as bool? ?? false,
        pollInterval: Duration(
          milliseconds:
              (json['pollIntervalMs'] as num?)?.toInt() ??
              fallback.pollInterval.inMilliseconds,
        ),
        heartbeatInterval: Duration(
          milliseconds:
              (json['heartbeatIntervalMs'] as num?)?.toInt() ??
              fallback.heartbeatInterval.inMilliseconds,
        ),
      );
}

// What POST /realtime/signaling-token answers: the credential this device
// logs in to Agora Signaling with (frontend/types/conversation.ts).
class SignalingToken {
  const SignalingToken({
    required this.appId,
    required this.rtmUserId,
    required this.token,
    required this.expiresAt,
    required this.serverTime,
  });

  final String appId;
  // Log in to Agora with this unchanged.
  final String rtmUserId;
  final String token;
  final DateTime expiresAt;
  // The backend's clock, so a hint's expiry is judged against it rather
  // than a wrong clock on the phone.
  final DateTime serverTime;

  factory SignalingToken.fromJson(Map<String, dynamic> json) => SignalingToken(
    appId: json['appId'] as String,
    rtmUserId: json['rtmUserId'] as String,
    token: json['token'] as String,
    expiresAt: DateTime.parse(json['expiresAt'] as String),
    serverTime: DateTime.parse(json['serverTime'] as String),
  );
}

// The public key hints are signed with (GET /realtime/hint-verification-key),
// fetched over HTTPS and never taken from a hint itself.
class HintVerificationKey {
  const HintVerificationKey({
    required this.keyId,
    required this.algorithm,
    required this.publicKey,
  });

  final String keyId;
  final String algorithm;
  // Base64url DER SubjectPublicKeyInfo.
  final String publicKey;

  factory HintVerificationKey.fromJson(Map<String, dynamic> json) =>
      HintVerificationKey(
        keyId: json['keyId'] as String,
        algorithm: json['algorithm'] as String,
        publicKey: json['publicKey'] as String,
      );
}
