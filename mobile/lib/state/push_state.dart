import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/auth_user.dart';
import '../models/push.dart';
import '../router/app_router.dart';
import '../router/notification_target.dart';
import '../router/routes.dart';
import '../services/core/api_exception.dart';
import '../services/push_background.dart';
import '../services/push_messaging.dart';
import '../services/push_notifier.dart';
import '../services/push_service.dart';
import 'account_state.dart';
import 'auth_state.dart';
import 'call_state.dart';
import 'preferences_state.dart';
import 'realtime_state.dart';

// Hùng (mobile-app.md §11): push (step 9). While a client or lawyer is
// signed in, the phone registers its FCM token; a push in front refreshes
// the screens (and shows a banner), one in the background is shown by
// push_background.dart, and a tap opens the page the bell would.

final pushServiceProvider = Provider(
  (ref) => PushService(ref.watch(apiClientProvider)),
);

// Replaced in main() by the started FirebasePushMessaging; off by default
// so tests and builds without Firebase run without push.
final pushMessagingProvider = Provider<PushMessaging>(
  (ref) => FirebasePushMessaging(false),
);

final pushNotifierProvider = Provider<PushNotifier>(
  (ref) => LocalPushNotifier(),
);

class PushState {
  const PushState({this.token, this.permitted = false});

  // The token the backend has for this phone, to remove at sign-out.
  final String? token;
  final bool permitted;
}

final pushProvider = NotifierProvider<PushController, PushState>(
  PushController.new,
);

// The tap that launched the app is acted on once, not again for every
// sign-in after it. Lives as long as the app (the controller is rebuilt
// per account).
class _LaunchTap {
  bool handled = false;
}

final _launchTapProvider = Provider((_) => _LaunchTap());

class PushController extends Notifier<PushState> {
  final _subscriptions = <StreamSubscription<Object?>>[];

  PushMessaging get _messaging => ref.read(pushMessagingProvider);

  @override
  PushState build() {
    final auth = ref.watch(authControllerProvider);
    ref.onDispose(() {
      for (final subscription in _subscriptions) {
        subscription.cancel();
      }
      _subscriptions.clear();
    });
    if (auth is! SignedIn || auth.user.role == UserRole.admin) {
      return const PushState();
    }
    if (!_messaging.available) return const PushState();
    final role = auth.user.role;
    final hooks = ref.read(signOutHooksProvider)..add(unregister);
    ref.onDispose(() => hooks.remove(unregister));
    // The language the notifications are worded in follows Settings.
    ref.listen(
      settingsProvider.select((settings) => settings.languageCode),
      (_, _) => _register(role),
    );
    Future.microtask(() => _start(role));
    return const PushState();
  }

  Future<void> _start(UserRole role) async {
    final notifier = ref.read(pushNotifierProvider);
    await notifier.init(onTap: (data, action) => _onTap(data, action, role));
    if (!ref.mounted) return;
    final permitted = await _messaging.requestPermission();
    if (!ref.mounted) return;
    state = PushState(token: state.token, permitted: permitted);
    await _register(role);
    if (!ref.mounted) return;
    _subscriptions
      ..add(_messaging.onTokenRefresh.listen((_) => _register(role)))
      ..add(_messaging.onForeground.listen((data) => _onForeground(data, role)))
      ..add(_messaging.onOpened.listen((data) => _onTap(data, null, role)));
    final launchTap = ref.read(_launchTapProvider);
    if (launchTap.handled) return;
    launchTap.handled = true;
    final launch = await notifier.launchTap();
    final initial = await _messaging.initialMessage();
    if (!ref.mounted) return;
    if (launch != null) {
      _onTap(launch.data, launch.action, role);
    } else if (initial != null) {
      _onTap(initial, null, role);
    }
  }

  String get _language {
    final chosen = ref.read(settingsProvider).languageCode;
    final code = chosen ?? PlatformDispatcher.instance.locale.languageCode;
    return code == 'en' ? 'en' : 'vi';
  }

  Future<void> _register(UserRole role) async {
    final String? token;
    try {
      token = await _messaging.token();
    } catch (_) {
      // No Play services, or offline: the next start tries again.
      return;
    }
    if (token == null || !ref.mounted) return;
    final language = _language;
    // For the background isolate, which has no providers.
    final prefs = ref.read(sharedPreferencesProvider);
    await prefs.setString(pushLanguageKey, language);
    await prefs.setString(pushRoleKey, role.name);
    try {
      await ref
          .read(pushServiceProvider)
          .register(
            token: token,
            platform: defaultTargetPlatform == TargetPlatform.iOS
                ? 'ios'
                : 'android',
            language: language,
          );
    } on ApiException {
      return;
    }
    if (ref.mounted) {
      state = PushState(token: token, permitted: state.permitted);
    }
  }

  // A push while the app is in front: the screens refresh at once, and
  // a banner says what happened unless the screen already shows it.
  void _onForeground(Map<String, dynamic> data, UserRole role) {
    final payload = PushPayload.parse(data);
    if (payload == null) return;
    ref.read(realtimeProvider.notifier).requestSync();
    switch (payload) {
      case NotificationPush(:final notification):
        ref
          ..invalidate(unreadNotificationsProvider)
          ..invalidate(notificationsProvider);
        if (_onScreen(notification.data['conversationSlug'])) return;
        ref
            .read(pushNotifierProvider)
            .present(payload, PushLocale(languageCode: _language, role: role));
      case CallEndedPush():
        // Takes down a ringing notification shown while in the background.
        ref
            .read(pushNotifierProvider)
            .present(payload, PushLocale(languageCode: _language, role: role));
      case CallRingingPush():
        // The in-app ringer takes over the screen; the sync rings it now.
        break;
    }
  }

  bool _onScreen(Object? conversationSlug) {
    if (conversationSlug is! String) return false;
    final path = ref
        .read(routerProvider)
        .routerDelegate
        .currentConfiguration
        .uri
        .path;
    return path == Routes.conversation(conversationSlug);
  }

  // A tap on a notification: the page the bell would open, or the call.
  void _onTap(Map<String, dynamic> data, String? action, UserRole role) {
    final payload = PushPayload.parse(data);
    if (payload == null) return;
    final router = ref.read(routerProvider);
    ref.read(realtimeProvider.notifier).requestSync();
    switch (payload) {
      case NotificationPush(:final notification):
        unawaited(
          ref
              .read(accountServiceProvider)
              .markNotificationRead(notification.id)
              .then<void>((_) {}, onError: (Object _) {}),
        );
        ref.invalidate(unreadNotificationsProvider);
        router.push(
          notificationTarget(notification, role) ?? Routes.notifications,
        );
      case CallRingingPush():
        if (action == pushActionDecline) {
          unawaited(
            ref
                .read(callServiceProvider)
                .end(payload.consultationSlug)
                .then<void>((_) {}, onError: (Object _) {}),
          );
        } else if (action == pushActionAnswer) {
          router.push(Routes.call(payload.conversationSlug));
        }
      // The notification itself: the in-app ringer shows the call, if it
      // is still ringing.
      case CallEndedPush():
        break;
    }
  }

  // Before signing out, while the session still works: this phone stops
  // getting the account's news. Best effort and quick.
  Future<void> unregister() async {
    final token = state.token;
    if (token == null) return;
    try {
      await ref
          .read(pushServiceProvider)
          .remove(token)
          .timeout(const Duration(seconds: 3));
    } catch (_) {
      // The token moves to whoever signs in next on this phone anyway.
    }
    try {
      await _messaging.deleteToken().timeout(const Duration(seconds: 3));
    } catch (_) {}
    if (ref.mounted) state = const PushState();
  }
}
