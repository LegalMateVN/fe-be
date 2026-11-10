import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../../models/auth_user.dart';

class StoredSession {
  const StoredSession({required this.refreshToken, required this.user});

  final String refreshToken;
  // The last user the backend sent, so the app opens on the right area
  // even when the backend can't be reached yet.
  final AuthUser user;
}

// What survives an app restart. The access token never does: it lives in
// memory only and comes back from /auth/refresh.
abstract interface class SessionStore {
  Future<StoredSession?> read();
  Future<void> write(StoredSession session);
  Future<void> clear();
}

// Android Keystore-backed storage; the refresh token is the one secret
// worth 30 days of access.
class SecureSessionStore implements SessionStore {
  SecureSessionStore([FlutterSecureStorage? storage])
    : _storage = storage ?? const FlutterSecureStorage();

  static const _refreshTokenKey = 'legalmate.refresh_token';
  static const _userKey = 'legalmate.user';

  final FlutterSecureStorage _storage;

  @override
  Future<StoredSession?> read() async {
    try {
      final refreshToken = await _storage.read(key: _refreshTokenKey);
      final user = await _storage.read(key: _userKey);
      if (refreshToken == null || user == null) return null;
      return StoredSession(
        refreshToken: refreshToken,
        user: AuthUser.fromJson(jsonDecode(user) as Map<String, dynamic>),
      );
    } on Object {
      // Unreadable (e.g. the Keystore key was reset): start signed out.
      await clear();
      return null;
    }
  }

  @override
  Future<void> write(StoredSession session) async {
    await _storage.write(key: _refreshTokenKey, value: session.refreshToken);
    await _storage.write(
      key: _userKey,
      value: jsonEncode(session.user.toJson()),
    );
  }

  @override
  Future<void> clear() async {
    await _storage.delete(key: _refreshTokenKey);
    await _storage.delete(key: _userKey);
  }
}
