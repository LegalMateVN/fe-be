import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app.dart';
import 'services/push_background.dart';
import 'services/push_messaging.dart';
import 'state/preferences_state.dart';
import 'state/push_state.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Phone layouts only, on both platforms (Info.plist and the manifest say
  // the same).
  await SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  final preferences = await SharedPreferences.getInstance();
  // Push (step 9). Without Firebase configured (iOS until its plist is
  // added) the app runs as before, without push.
  final push = await FirebasePushMessaging.start(pushBackgroundHandler);
  runApp(
    ProviderScope(
      overrides: [
        sharedPreferencesProvider.overrideWithValue(preferences),
        pushMessagingProvider.overrideWithValue(push),
      ],
      child: const LegalMateApp(),
    ),
  );
}
