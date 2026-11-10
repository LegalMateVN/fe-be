// Build-time settings, passed with --dart-define (or --dart-define-from-file,
// see README.md). The defaults point at the local backend as the Android
// emulator sees it: 10.0.2.2 is the host machine's localhost.
abstract final class Env {
  static const apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:23000',
  );

  // Shown to admins, who have no area in the app.
  static const webBaseUrl = String.fromEnvironment(
    'WEB_BASE_URL',
    defaultValue: 'http://localhost:23001',
  );
}
