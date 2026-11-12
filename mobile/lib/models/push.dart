import 'dart:convert';

import 'account.dart';

// What a push carries (phase2-data-model.md §4, "Push"): only ids and the
// bell's type + data, never a message's content. The backend sends three
// kinds; anything else is ignored.
sealed class PushPayload {
  const PushPayload();

  // FCM data, or the payload a shown notification kept for its tap.
  static PushPayload? parse(Map<String, dynamic> data) {
    switch (data['kind']) {
      case 'notification':
        final id = int.tryParse('${data['notificationId']}');
        final type = data['type'];
        if (id == null || type is! String) return null;
        Map<String, dynamic> fields = const {};
        try {
          final decoded = jsonDecode('${data['data'] ?? '{}'}');
          if (decoded is Map) fields = decoded.cast<String, dynamic>();
        } on FormatException {
          // A bell row without data still opens the list.
        }
        return NotificationPush(
          AppNotification(
            id: id,
            type: type,
            data: fields,
            createdAt: DateTime.now(),
          ),
        );
      case 'call':
        final callId = int.tryParse('${data['callId']}');
        if (callId == null) return null;
        if (data['event'] == 'ended') return CallEndedPush(callId);
        final conversation = data['conversationSlug'];
        final consultation = data['consultationSlug'];
        final until = DateTime.tryParse('${data['ringingUntil']}');
        if (conversation is! String ||
            consultation is! String ||
            until == null) {
          return null;
        }
        return CallRingingPush(
          callId: callId,
          conversationSlug: conversation,
          consultationSlug: consultation,
          callerName: '${data['name'] ?? ''}',
          serviceName: '${data['serviceName'] ?? ''}',
          ringingUntil: until,
        );
    }
    return null;
  }

  // Kept with a shown notification, to act on its tap.
  Map<String, String> toData();
}

// One row of the bell, the same one GET /notifications lists.
class NotificationPush extends PushPayload {
  const NotificationPush(this.notification);

  final AppNotification notification;

  @override
  Map<String, String> toData() => {
    'kind': 'notification',
    'notificationId': '${notification.id}',
    'type': notification.type,
    'data': jsonEncode(notification.data),
  };
}

// Somebody is calling and the app may be closed.
class CallRingingPush extends PushPayload {
  const CallRingingPush({
    required this.callId,
    required this.conversationSlug,
    required this.consultationSlug,
    required this.callerName,
    required this.serviceName,
    required this.ringingUntil,
  });

  final int callId;
  final String conversationSlug;
  final String consultationSlug;
  final String callerName;
  final String serviceName;
  final DateTime ringingUntil;

  @override
  Map<String, String> toData() => {
    'kind': 'call',
    'event': 'ringing',
    'callId': '$callId',
    'conversationSlug': conversationSlug,
    'consultationSlug': consultationSlug,
    'name': callerName,
    'serviceName': serviceName,
    'ringingUntil': ringingUntil.toUtc().toIso8601String(),
  };
}

// The call stopped ringing (answered elsewhere, refused, given up).
class CallEndedPush extends PushPayload {
  const CallEndedPush(this.callId);

  final int callId;

  @override
  Map<String, String> toData() => {
    'kind': 'call',
    'event': 'ended',
    'callId': '$callId',
  };
}
