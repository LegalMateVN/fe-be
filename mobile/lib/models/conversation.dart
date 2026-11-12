import 'call.dart';

// The chat between a client and a lawyer (frontend/types/conversation.ts,
// phase2-data-model.md §3.2). A pair keeps one conversation across every
// consultation they have together; sending is only open while one is in
// progress.

// Why the composer is closed (ChatRoom.blockedReason).
enum SendBlockedReason {
  noActiveConsultation('no_active_consultation'),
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
  });

  final String fileName;
  final String mimeType;
  final int size;
  final String url;

  bool get isImage => mimeType.startsWith('image/');
  bool get isPdf => mimeType == 'application/pdf';

  factory MessageAttachment.fromJson(Map<String, dynamic> json) =>
      MessageAttachment(
        fileName: json['fileName'] as String? ?? '',
        mimeType: json['mimeType'] as String? ?? '',
        size: (json['size'] as num?)?.toInt() ?? 0,
        url: json['url'] as String? ?? '',
      );
}

enum MessageType {
  text,
  file,
  system;

  static MessageType parse(Object? value) =>
      values.firstWhere((type) => type.name == value, orElse: () => text);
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
  });

  final String id;
  final MessageType type;
  final String content;
  final List<MessageAttachment> attachments;
  final bool mine;
  final String? consultationSlug;
  final DateTime? readAt;
  final DateTime createdAt;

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
  });

  final String slug;
  final String serviceName;
  final DateTime startAt;
  final DateTime endAt;
  final bool hasStarted;

  factory RoomConsultation.fromJson(Map<String, dynamic> json) =>
      RoomConsultation(
        slug: json['slug'] as String,
        serviceName: json['serviceName'] as String? ?? '',
        startAt: DateTime.parse(json['startAt'] as String),
        endAt: DateTime.parse(json['endAt'] as String),
        hasStarted: json['hasStarted'] as bool? ?? true,
      );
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
    this.blockedReason,
    this.canCall = false,
    this.callBlockedReason,
    this.activeCall,
  });

  final String conversationSlug;
  final ChatParty otherParty;
  final RoomConsultation? activeConsultation;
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
