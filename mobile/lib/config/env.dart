import 'dart:io' show Platform;

// Build-time settings, passed with --dart-define (or --dart-define-from-file,
// see README.md). Without API_BASE_URL the app talks to the local backend
// as each simulator sees the host machine: 10.0.2.2 from the Android
// emulator, localhost from the iOS Simulator.
abstract final class Env {
  static const _apiBaseUrl = String.fromEnvironment('API_BASE_URL');

  static String get apiBaseUrl => _apiBaseUrl.isNotEmpty
      ? _apiBaseUrl
      : Platform.isIOS
      ? 'http://localhost:23000'
      : 'http://10.0.2.2:23000';

  // Shown to admins, who have no area in the app.
  static const webBaseUrl = String.fromEnvironment(
    'WEB_BASE_URL',
    defaultValue: 'http://localhost:23001',
  );
}
