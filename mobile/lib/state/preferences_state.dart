import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

// The device's preferences store, opened in main() before the app starts
// (tests pass their own).
final sharedPreferencesProvider = Provider<SharedPreferences>(
  (ref) => throw UnimplementedError('Override in main() and in tests'),
);

// The user's language and theme choices on this device (Account →
// Settings). Null language = follow the phone.
class AppSettings {
  const AppSettings({this.languageCode, this.themeMode = ThemeMode.system});

  final String? languageCode;
  final ThemeMode themeMode;
}

final settingsProvider = NotifierProvider<SettingsController, AppSettings>(
  SettingsController.new,
);

class SettingsController extends Notifier<AppSettings> {
  static const _languageKey = 'settings.language';
  static const _themeKey = 'settings.theme';

  SharedPreferences get _prefs => ref.read(sharedPreferencesProvider);

  @override
  AppSettings build() {
    final prefs = ref.watch(sharedPreferencesProvider);
    return AppSettings(
      languageCode: prefs.getString(_languageKey),
      themeMode:
          ThemeMode.values.asNameMap()[prefs.getString(_themeKey)] ??
          ThemeMode.system,
    );
  }

  Future<void> setLanguage(String? code) async {
    code == null
        ? await _prefs.remove(_languageKey)
        : await _prefs.setString(_languageKey, code);
    state = AppSettings(languageCode: code, themeMode: state.themeMode);
  }

  Future<void> setThemeMode(ThemeMode mode) async {
    await _prefs.setString(_themeKey, mode.name);
    state = AppSettings(languageCode: state.languageCode, themeMode: mode);
  }
}
