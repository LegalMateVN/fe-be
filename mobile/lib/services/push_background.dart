import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/widgets.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../models/auth_user.dart';
import '../models/push.dart';
import 'push_notifier.dart';

// Where PushController leaves the language and role for the isolate below.
const pushLanguageKey = 'push.language';
const pushRoleKey = 'push.role';

// A push that arrived while the app was in the background or closed
// (Android runs this in an isolate of its own, with no providers and no
// session): show it in the app's words. Acting on it waits for the tap.
@pragma('vm:entry-point')
Future<void> pushBackgroundHandler(RemoteMessage message) async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp();
  final payload = PushPayload.parse(message.data);
  if (payload == null) return;
  final prefs = await SharedPreferences.getInstance();
  final notifier = LocalPushNotifier();
  await notifier.init();
  await notifier.present(payload, pushLocaleFrom(prefs));
}

PushLocale pushLocaleFrom(SharedPreferences prefs) => PushLocale(
  languageCode: prefs.getString(pushLanguageKey) == 'en' ? 'en' : 'vi',
  role: prefs.getString(pushRoleKey) == UserRole.lawyer.name
      ? UserRole.lawyer
      : UserRole.user,
);
