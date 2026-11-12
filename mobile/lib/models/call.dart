import 'conversation.dart';

// A consultation's voice / video call (frontend/types/conversation.ts,
// phase2-data-model.md §4 "Gọi điện trong phiên"). The backend owns the
// call: who is calling, whether it was answered and when ringing gives up
// all come from it.

// Why a room cannot call (ChatRoom.callBlockedReason).
enum CallBlockedReason {
  notACallService('not_a_call_service'),
  notInProgress('not_in_progress'),
  callsUnavailable('calls_unavailable');

  const CallBlockedReason(this.value);

  final String value;

  // Null when calling is open; anything unknown reads as "not running".
  static CallBlockedReason? parse(Object? value) => value == null
      ? null
      : values.firstWhere(
          (reason) => reason.value == value,
          orElse: () => notInProgress,
        );
}

// The call a room has right now, as the backend reports it: how the other
// side finds out somebody is calling.
class ActiveCall {
  const ActiveCall({
    required this.callId,
    required this.startedAt,
    required this.mine,
    required this.ringingUntil,
    this.answeredAt,
  });

  final int callId;
  final DateTime startedAt;
  // Null while it is still ringing.
  final DateTime? answeredAt;
  // True when we are the one calling.
  final bool mine;
  // When ringing gives up if nobody answers.
  final DateTime ringingUntil;

  bool get ringing => answeredAt == null;

  // Ringing from the other side, not picked up yet.
  bool get incoming => ringing && !mine;

  factory ActiveCall.fromJson(Map<String, dynamic> json) => ActiveCall(
    callId: (json['callId'] as num).toInt(),
    startedAt: DateTime.parse(json['startedAt'] as String),
    answeredAt: DateTime.tryParse(json['answeredAt'] as String? ?? ''),
    mine: json['mine'] as bool? ?? false,
    ringingUntil: DateTime.parse(json['ringingUntil'] as String),
  );

  static ActiveCall? maybe(Object? json) =>
      json is Map<String, dynamic> ? ActiveCall.fromJson(json) : null;
}

// What POST /consultations/:slug/call answers: the channel to join. The
// backend picks the channel, the uid (a role, not an account id) and the
// token; the app only carries the microphone and camera.
class CallCredential {
  const CallCredential({
    required this.call,
    required this.roomId,
    required this.appId,
    required this.token,
    required this.uid,
    required this.expiresAt,
  });

  final ActiveCall call;
  final String roomId;
  final String appId;
  final String token;
  final int uid;
  final DateTime expiresAt;

  factory CallCredential.fromJson(Map<String, dynamic> json) => CallCredential(
    call: ActiveCall.fromJson(json),
    roomId: json['roomId'] as String,
    appId: json['appId'] as String,
    token: json['token'] as String,
    uid: (json['uid'] as num).toInt(),
    expiresAt: DateTime.parse(json['expiresAt'] as String),
  );
}

// GET /conversations/current-call: the call this person has open on any
// screen, and which room it belongs to. What the ringer asks for.
class CurrentCall {
  const CurrentCall({
    required this.conversationSlug,
    required this.consultationSlug,
    required this.serviceName,
    required this.otherParty,
    required this.call,
  });

  final String conversationSlug;
  final String consultationSlug;
  final String serviceName;
  final ChatParty otherParty;
  final ActiveCall call;

  factory CurrentCall.fromJson(Map<String, dynamic> json) => CurrentCall(
    conversationSlug: json['conversationSlug'] as String,
    consultationSlug: json['consultationSlug'] as String,
    serviceName: json['serviceName'] as String? ?? '',
    otherParty: ChatParty.fromJson(json['otherParty'] as Map<String, dynamic>?),
    call: ActiveCall.fromJson(json['call'] as Map<String, dynamic>),
  );
}
