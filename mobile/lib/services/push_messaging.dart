import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';

// Firebase Cloud Messaging behind an interface, so tests stand in for it
// (the plugin only runs on a phone) and no Firebase type leaves this file.
abstract class PushMessaging {
  // False when Firebase is not set up for this build (no
  // GoogleService-Info.plist on iOS yet): the app then runs without push.
  bool get available;

  // Asks to show notifications (Android 13+, iOS). True when allowed.
  Future<bool> requestPermission();

  Future<String?> token();

  Stream<String> get onTokenRefresh;

  // A push that arrived while the app was in front.
  Stream<Map<String, dynamic>> get onForeground;

  // A notification iOS showed by itself was tapped (Android notifications
  // are shown by the app, see PushNotifier).
  Stream<Map<String, dynamic>> get onOpened;

  // The push whose notification launched the app, if any.
  Future<Map<String, dynamic>?> initialMessage();

  Future<void> deleteToken();
}

class FirebasePushMessaging implements PushMessaging {
  FirebasePushMessaging(this.available);

  // Called once in main(), before runApp. Never throws: without Firebase
  // configured the app works as before, on polling and hints.
  static Future<FirebasePushMessaging> start(
    BackgroundMessageHandler background,
  ) async {
    try {
      await Firebase.initializeApp();
      FirebaseMessaging.onBackgroundMessage(background);
      return FirebasePushMessaging(true);
    } catch (_) {
      return FirebasePushMessaging(false);
    }
  }

  @override
  final bool available;

  FirebaseMessaging get _messaging => FirebaseMessaging.instance;

  @override
  Future<bool> requestPermission() async {
    if (!available) return false;
    final settings = await _messaging.requestPermission();
    return settings.authorizationStatus == AuthorizationStatus.authorized ||
        settings.authorizationStatus == AuthorizationStatus.provisional;
  }

  @override
  Future<String?> token() async => available ? _messaging.getToken() : null;

  @override
  Stream<String> get onTokenRefresh =>
      available ? _messaging.onTokenRefresh : const Stream.empty();

  @override
  Stream<Map<String, dynamic>> get onForeground => available
      ? FirebaseMessaging.onMessage.map((message) => message.data)
      : const Stream.empty();

  @override
  Stream<Map<String, dynamic>> get onOpened => available
      ? FirebaseMessaging.onMessageOpenedApp.map((message) => message.data)
      : const Stream.empty();

  @override
  Future<Map<String, dynamic>?> initialMessage() async {
    if (!available) return null;
    return (await _messaging.getInitialMessage())?.data;
  }

  @override
  Future<void> deleteToken() async {
    if (available) await _messaging.deleteToken();
  }
}
