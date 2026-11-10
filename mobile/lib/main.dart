import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app.dart';
import 'state/preferences_state.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Phone layouts only, on both platforms (Info.plist and the manifest say
  // the same).
  await SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  final preferences = await SharedPreferences.getInstance();
  runApp(
    ProviderScope(
      overrides: [sharedPreferencesProvider.overrideWithValue(preferences)],
      child: const LegalMateApp(),
    ),
  );
}
