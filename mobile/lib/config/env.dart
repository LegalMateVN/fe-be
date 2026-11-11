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

  // A link the backend built from its BACKEND_PUBLIC_URL (chat files,
  // avatars). Locally that is http://localhost:23000, which the Android
  // emulator can't reach, so a localhost link is pointed at apiBaseUrl
  // instead. Any other link is returned as it is.
  static String reachable(String url) {
    final uri = Uri.tryParse(url);
    if (uri == null || !_localHosts.contains(uri.host)) return url;
    final api = Uri.parse(apiBaseUrl);
    return uri
        .replace(scheme: api.scheme, host: api.host, port: api.port)
        .toString();
  }

  static const _localHosts = {'localhost', '127.0.0.1'};

  // Shown to admins, who have no area in the app.
  static const webBaseUrl = String.fromEnvironment(
    'WEB_BASE_URL',
    defaultValue: 'http://localhost:23001',
  );
}
