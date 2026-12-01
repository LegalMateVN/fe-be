import 'dart:async';

import '../../models/auth.dart';
import '../../models/auth_user.dart';
import 'api_exception.dart';
import '../auth_service.dart';
import 'session_store.dart';

// Why a session ended without the user signing out. `message` is the
// backend's translated text (auth.sessionExpired, auth.accountLocked,
// auth.accountDeleted) when there is one.
class SessionEnded {
  const SessionEnded([this.message]);

  final String? message;
}

// The tokens of the signed-in device, as frontend/lib/auth-session.ts does
// for a tab: the access token (15 minutes) in memory, the refresh token
// (30 days unused, 90 at most) in secure storage.
//
// Many requests failing together trigger a single /auth/refresh (the
// in-flight call is shared), then all retry with the new token. The refresh
// token doesn't rotate, so a refresh repeated after a dropped response is
// harmless.
class AuthSession {
  AuthSession({
    required this.authService,
    required this.store,
    DateTime Function()? clock,
  }) : _clock = clock ?? DateTime.now;

  // Refreshed this long before it expires, so a request never leaves with a
  // token that dies on the way.
  static const expiryMargin = Duration(seconds: 30);

  final AuthService authService;
  final SessionStore store;
  final DateTime Function() _clock;

  String? _accessToken;
  DateTime? _accessExpiresAt;
  String? _refreshToken;
  AuthUser? _user;
  Future<String?>? _refreshing;

  final _userChanges = StreamController<AuthUser>.broadcast();
  final _ended = StreamController<SessionEnded>.broadcast();

  AuthUser? get user => _user;
  bool get isActive => _refreshToken != null;

  // Each time the backend sends the user again (sign-in, refresh).
  Stream<AuthUser> get userChanges => _userChanges.stream;

  // The backend ended the session (refresh answered 401). Not fired by
  // signOut().
  Stream<SessionEnded> get ended => _ended.stream;

  // The session saved by a previous run, without calling the backend; the
  // access token comes with the first refresh.
  Future<AuthUser?> restore() async {
    final stored = await store.read();
    if (stored == null) return null;
    _refreshToken = stored.refreshToken;
    _user = stored.user;
    return stored.user;
  }

  Future<void> start(LoginResult result) async {
    await store.write(
      StoredSession(refreshToken: result.refreshToken, user: result.user),
    );
    _apply(result);
  }

  // A token good for the next request, refreshed first when it is about to
  // expire. Null when signed out or when the session just ended. Throws
  // ApiException when the backend can't be reached.
  Future<String?> validAccessToken() async {
    if (!isActive) return null;
    final expiresAt = _accessExpiresAt;
    if (_accessToken != null &&
        expiresAt != null &&
        _clock().isBefore(expiresAt.subtract(expiryMargin))) {
      return _accessToken;
    }
    return refresh();
  }

  // A new access token, or null when the session is over (it is then
  // cleared and `ended` fires). Throws ApiException when the backend can't
  // be reached or Keycloak is down (503): the session is kept.
  Future<String?> refresh() {
    if (!isActive) return Future.value();
    return _refreshing ??= _refresh().whenComplete(() => _refreshing = null);
  }

  Future<String?> _refresh() async {
    final refreshToken = _refreshToken!;
    try {
      final result = await authService.refresh(refreshToken);
      // Signed out while the refresh was on its way.
      if (_refreshToken != refreshToken) return null;
      await store.write(
        StoredSession(refreshToken: result.refreshToken, user: result.user),
      );
      _apply(result);
      return result.accessToken;
    } on ApiException catch (error) {
      if (error.statusCode != 401) rethrow;
      if (_refreshToken == refreshToken) {
        await _clear();
        if (!_ended.isClosed) _ended.add(SessionEnded(error.message));
      }
      return null;
    }
  }

  // The user changed their profile (name, avatar...): keep the saved copy
  // in step so the next start-up opens with it.
  Future<void> replaceUser(AuthUser user) async {
    final refreshToken = _refreshToken;
    if (refreshToken == null) return;
    _user = user;
    await store.write(StoredSession(refreshToken: refreshToken, user: user));
    if (!_userChanges.isClosed) _userChanges.add(user);
  }

  // Ends this device's Keycloak session and forgets the tokens. The tokens
  // are forgotten even when the backend can't be reached: the session then
  // simply expires on its own.
  Future<void> signOut() async {
    final refreshToken = _refreshToken;
    await _clear();
    if (refreshToken == null) return;
    try {
      await authService.logout(refreshToken);
    } on ApiException {
      // Best effort, see above.
    }
  }

  void _apply(LoginResult result) {
    _accessToken = result.accessToken;
    _accessExpiresAt = _clock().add(Duration(seconds: result.expiresIn));
    _refreshToken = result.refreshToken;
    _user = result.user;
    if (!_userChanges.isClosed) _userChanges.add(result.user);
  }

  Future<void> _clear() async {
    _accessToken = null;
    _accessExpiresAt = null;
    _refreshToken = null;
    _user = null;
    await store.clear();
  }

  Future<void> dispose() async {
    await _userChanges.close();
    await _ended.close();
  }
}
