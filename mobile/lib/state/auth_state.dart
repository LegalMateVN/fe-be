import 'dart:async';
import 'dart:ui';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config/env.dart';
import '../models/auth_user.dart';
import '../services/core/api_client.dart';
import '../services/core/api_exception.dart';
import '../services/auth_service.dart';
import '../services/core/auth_session.dart';
import '../services/core/session_store.dart';
import 'preferences_state.dart';

sealed class AuthState {
  const AuthState();
}

// Reading the saved session at start-up; the splash screen shows.
class AuthRestoring extends AuthState {
  const AuthRestoring();
}

class SignedOut extends AuthState {
  const SignedOut({this.notice});

  // Why the app signed the user out on its own (backend message), shown
  // once on the sign-in screen.
  final String? notice;
}

class SignedIn extends AuthState {
  const SignedIn(this.user);

  final AuthUser user;
}

// Thrown by AuthController.login for an admin account: admins use the web.
class AdminNotSupported implements Exception {
  const AdminNotSupported();
}

// "vi" unless the phone is set to English, as the web defaults to "vi".
String phoneLanguage() =>
    PlatformDispatcher.instance.locale.languageCode == 'en' ? 'en' : 'vi';

final sessionStoreProvider = Provider<SessionStore>(
  (ref) => SecureSessionStore(),
);

// The Dio every service uses, with the AuthInterceptor already added.
final apiClientProvider = Provider((ref) {
  final dio = createDio(Env.apiBaseUrl);
  ref.onDispose(dio.close);
  return dio;
});

final authServiceProvider = Provider(
  (ref) => AuthService(ref.watch(apiClientProvider)),
);

final authSessionProvider = Provider((ref) {
  final dio = ref.watch(apiClientProvider);
  final session = AuthSession(
    authService: ref.watch(authServiceProvider),
    store: ref.watch(sessionStoreProvider),
  );
  dio.interceptors.add(
    AuthInterceptor(
      dio: dio,
      session: session,
      // The language chosen in Settings, else the phone's.
      language: () =>
          ref.read(settingsProvider).languageCode ?? phoneLanguage(),
    ),
  );
  ref.onDispose(session.dispose);
  return session;
});

final authControllerProvider = NotifierProvider<AuthController, AuthState>(
  AuthController.new,
);

// Work that must happen while the session still works, just before
// signing out. A list rather than a direct call: those features watch the
// auth state, so AuthController reading them would be circular.
class SignOutHooks {
  final _hooks = <Future<void> Function()>[];

  void add(Future<void> Function() hook) => _hooks.add(hook);

  void remove(Future<void> Function() hook) => _hooks.remove(hook);

  Future<void> run() async {
    for (final hook in List.of(_hooks)) {
      try {
        await hook();
      } catch (_) {
        // Signing out never waits on, or fails because of, a hook.
      }
    }
  }
}

final signOutHooksProvider = Provider((_) => SignOutHooks());

// The signed-in user for the screens, the way frontend/store/auth-store.ts
// is for the web. The router reads it to pick the client or lawyer area.
class AuthController extends Notifier<AuthState> {
  AuthSession get _session => ref.read(authSessionProvider);
  AuthService get _authService => ref.read(authServiceProvider);

  @override
  AuthState build() {
    final session = ref.watch(authSessionProvider);
    final subscriptions = [
      session.userChanges.listen(_onUser),
      session.ended.listen((ended) => state = SignedOut(notice: ended.message)),
    ];
    ref.onDispose(() {
      for (final subscription in subscriptions) {
        subscription.cancel();
      }
    });
    unawaited(_restore(session));
    return const AuthRestoring();
  }

  // Opens on the saved user straight away when the backend can't be
  // reached (the next request refreshes again), like the web keeps `user`
  // from localStorage. The fresh user from /auth/refresh replaces it.
  Future<void> _restore(AuthSession session) async {
    final saved = await session.restore();
    if (saved == null) {
      state = const SignedOut();
      return;
    }
    try {
      await session.refresh();
    } on ApiException {
      if (session.isActive) state = SignedIn(saved);
    }
  }

  void _onUser(AuthUser user) {
    // Only a role change made on the web could get here; the app never
    // keeps an admin session.
    if (user.role == UserRole.admin) {
      unawaited(_session.signOut());
      state = const SignedOut();
      return;
    }
    state = SignedIn(user);
  }

  // Throws ApiException (wrong password, email not confirmed, locked...) or
  // AdminNotSupported. The backend has already opened a Keycloak session
  // for an admin, so it is ended right away.
  Future<void> login(String email, String password) async {
    final result = await _authService.login(email.trim(), password);
    if (result.user.role == UserRole.admin) {
      try {
        await _authService.logout(result.refreshToken);
      } on ApiException {
        // The session expires on its own.
      }
      throw const AdminNotSupported();
    }
    await _session.start(result);
  }

  // After an edit of the profile, so headers and the account page show it.
  Future<void> updateUser({
    required String name,
    String? phone,
    String? avatarUrl,
  }) async {
    final current = state;
    if (current is! SignedIn) return;
    final user = current.user;
    await _session.replaceUser(
      AuthUser(
        id: user.id,
        name: name,
        email: user.email,
        role: user.role,
        phone: phone,
        avatarUrl: avatarUrl,
      ),
    );
  }

  Future<void> logout() async {
    // While the session still works (push unregisters this phone).
    await ref.read(signOutHooksProvider).run();
    await _session.signOut();
    state = const SignedOut();
  }
}
