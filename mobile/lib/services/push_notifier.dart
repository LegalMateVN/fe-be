import 'dart:convert';
import 'dart:typed_data';
import 'dart:ui';

import 'package:flutter/services.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

import '../l10n/generated/app_localizations.dart';
import '../models/auth_user.dart';
import '../models/push.dart';
import '../utils/notification_text.dart';

// How the phone words a push: the app's language and the account's role
// (a few bell texts differ for lawyers). Saved by PushController, read by
// the background isolate, which has no providers.
class PushLocale {
  const PushLocale({required this.languageCode, required this.role});

  final String languageCode;
  final UserRole role;
}

// A shown notification was tapped: what it carried, and which button
// (null for the notification itself).
typedef PushTap = void Function(Map<String, dynamic> data, String? action);

// The notifications the app shows itself (Android receives data-only
// pushes, so the words come from the same texts as the in-app bell). An
// interface so tests stand in for the plugin.
abstract class PushNotifier {
  Future<void> init({PushTap? onTap});

  Future<void> present(PushPayload payload, PushLocale locale);

  // The tap that launched the app from a notification, if any.
  Future<({Map<String, dynamic> data, String? action})?> launchTap();

  // Takes a call's ringing notification down: the call ended, or the app's
  // own ringer has it on screen (widgets/call/incoming_call_overlay.dart).
  Future<void> cancelCall(int callId);
}

// Button ids of the incoming call notification.
const pushActionAnswer = 'answer';
const pushActionDecline = 'decline';

const _channelGeneral = 'general';
const _channelMessages = 'messages';
const _channelUrgent = 'urgent';
// A new id would be needed to change the sound: Android freezes a channel
// once created.
const _channelCalls = 'calls_v1';

// The status bar icon: the logo as a white silhouette
// (res/drawable-*/ic_notification.png, drawn by tool/app_icon.py), in the
// brand red where Android colors it (theme/tokens/colors.dart).
const _smallIcon = 'ic_notification';
const _accent = Color(0xFFC8102E);

// Android's FLAG_INSISTENT: the ringtone repeats until the call is
// answered, refused or times out, as a phone call does.
const _flagInsistent = 4;

int _callNotificationId(int callId) => (1 << 30) | (callId & 0x3fffffff);

class LocalPushNotifier implements PushNotifier {
  final _plugin = FlutterLocalNotificationsPlugin();

  @override
  Future<void> init({PushTap? onTap}) async {
    await _plugin.initialize(
      settings: const InitializationSettings(
        android: AndroidInitializationSettings(_smallIcon),
        iOS: DarwinInitializationSettings(
          requestAlertPermission: false,
          requestBadgePermission: false,
          requestSoundPermission: false,
        ),
      ),
      onDidReceiveNotificationResponse: onTap == null
          ? null
          : (response) {
              final data = _decode(response.payload);
              if (data != null) onTap(data, response.actionId);
            },
    );
  }

  @override
  Future<({Map<String, dynamic> data, String? action})?> launchTap() async {
    final details = await _plugin.getNotificationAppLaunchDetails();
    final response = details?.notificationResponse;
    if (details?.didNotificationLaunchApp != true || response == null) {
      return null;
    }
    final data = _decode(response.payload);
    return data == null ? null : (data: data, action: response.actionId);
  }

  @override
  Future<void> present(PushPayload payload, PushLocale locale) async {
    final l10n = lookupAppLocalizations(Locale(locale.languageCode));
    switch (payload) {
      case CallEndedPush(:final callId):
        await cancelCall(callId);
      case CallRingingPush():
        await _showCall(payload, l10n);
      case NotificationPush(:final notification):
        final channel = switch (notification.type) {
          'new_message' || 'call_missed' => _channelMessages,
          'instant_request_incoming' => _channelUrgent,
          _ => _channelGeneral,
        };
        await _plugin.show(
          id: notification.id & 0x3fffffff,
          title: 'LegalMateVN',
          body: notificationText(
            notification,
            languageCode: locale.languageCode,
            role: locale.role,
          ),
          notificationDetails: NotificationDetails(
            android: AndroidNotificationDetails(
              channel,
              _channelName(channel, l10n),
              importance: channel == _channelGeneral
                  ? Importance.defaultImportance
                  : Importance.high,
              priority: channel == _channelGeneral
                  ? Priority.defaultPriority
                  : Priority.high,
              styleInformation: const BigTextStyleInformation(''),
              icon: _smallIcon,
              color: _accent,
            ),
            iOS: const DarwinNotificationDetails(),
          ),
          payload: jsonEncode(payload.toData()),
        );
    }
  }

  @override
  Future<void> cancelCall(int callId) async {
    try {
      await _plugin.cancel(id: _callNotificationId(callId));
    } on MissingPluginException {
      // No notifications here (a widget test).
    }
  }

  Future<void> _showCall(CallRingingPush call, AppLocalizations l10n) async {
    final left = call.ringingUntil.difference(DateTime.now());
    if (left.isNegative) return;
    final name = call.callerName.isEmpty ? l10n.callTitle : call.callerName;
    await _plugin.show(
      id: _callNotificationId(call.callId),
      title: name,
      body: l10n.callIncoming(name),
      notificationDetails: NotificationDetails(
        android: AndroidNotificationDetails(
          _channelCalls,
          _channelName(_channelCalls, l10n),
          importance: Importance.max,
          priority: Priority.max,
          category: AndroidNotificationCategory.call,
          icon: _smallIcon,
          color: _accent,
          fullScreenIntent: true,
          ongoing: true,
          autoCancel: false,
          timeoutAfter: left.inMilliseconds,
          subText: call.serviceName.isEmpty ? null : call.serviceName,
          sound: const UriAndroidNotificationSound(
            'content://settings/system/ringtone',
          ),
          audioAttributesUsage: AudioAttributesUsage.notificationRingtone,
          additionalFlags: Int32List.fromList([_flagInsistent]),
          actions: [
            AndroidNotificationAction(
              pushActionDecline,
              l10n.callDecline,
              showsUserInterface: true,
            ),
            AndroidNotificationAction(
              pushActionAnswer,
              l10n.callAnswer,
              showsUserInterface: true,
            ),
          ],
        ),
        iOS: const DarwinNotificationDetails(
          interruptionLevel: InterruptionLevel.timeSensitive,
        ),
      ),
      payload: jsonEncode(call.toData()),
    );
  }

  String _channelName(String channel, AppLocalizations l10n) =>
      switch (channel) {
        _channelMessages => l10n.pushChannelMessages,
        _channelUrgent => l10n.pushChannelUrgent,
        _channelCalls => l10n.pushChannelCalls,
        _ => l10n.pushChannelGeneral,
      };

  static Map<String, dynamic>? _decode(String? payload) {
    if (payload == null || payload.isEmpty) return null;
    try {
      final decoded = jsonDecode(payload);
      return decoded is Map ? decoded.cast<String, dynamic>() : null;
    } on FormatException {
      return null;
    }
  }
}
