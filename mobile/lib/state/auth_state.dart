import 'dart:async';
import 'dart:ui';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config/env.dart';
import '../models/auth.dart';
import '../models/auth_user.dart';
import '../services/core/api_client.dart';
import '../services/core/api_exception.dart';
import '../services/auth_service.dart';
import '../services/core/auth_session.dart';
import '../services/core/session_store.dart';
import '../services/google_sign_in_browser.dart';
import '../utils/pkce.dart';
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

// Thrown by AuthController.loginWithGoogle when the trip to Google ended on
// an error, or came back with an answer this sign-in didn't ask for.
class GoogleSignInFailed implements Exception {
  const GoogleSignInFailed();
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

final googleSignInBrowserProvider = Provider<GoogleSignInBrowser>(
  (_) => DeviceGoogleSignInBrowser(),
);

// Whether to show "Continue with Google": null (no button) until Google is
// set up on the Keycloak side, or when the backend can't say.
final googleSignInConfigProvider =
    FutureProvider.autoDispose<GoogleSignInConfig?>((ref) async {
      try {
        final config = await ref.watch(authServiceProvider).googleConfig();
        return config.enabled ? config : null;
      } on ApiException {
        return null;
      }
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

  // Sign in with Google (keycloak-auth.md, "Đăng nhập bằng Google"),
  // clients only. False when the user closed the browser or cancelled at
  // Google. Throws GoogleSignInFailed, or ApiException from the backend (a
  // lawyer's account: 403 with data.accountRole).
  Future<bool> loginWithGoogle(GoogleSignInConfig config) async {
    final pkce = Pkce.generate();
    final state = randomUrlToken(16);
    final url = Uri.parse(config.authorizationEndpoint).replace(
      queryParameters: {
        'client_id': config.clientId,
        'response_type': 'code',
        'scope': 'openid',
        'redirect_uri': GoogleSignInBrowser.redirectUri,
        'state': state,
        'code_challenge': pkce.challenge,
        'code_challenge_method': 'S256',
        // Keycloak's own pages on the way speak the app's language.
        'ui_locales':
            ref.read(settingsProvider).languageCode ?? phoneLanguage(),
      },
    );
    final returned = await ref
        .read(googleSignInBrowserProvider)
        .open(url.toString());
    if (returned == null) return false;
    final query = returned.queryParameters;
    if (query['error'] == 'access_denied') return false;
    final code = query['code'];
    if (query['error'] != null || code == null || query['state'] != state) {
      throw const GoogleSignInFailed();
    }
    final result = await _authService.googleSignIn(
      code: code,
      codeVerifier: pkce.verifier,
      redirectUri: GoogleSignInBrowser.redirectUri,
    );
    await _session.start(result);
    return true;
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
