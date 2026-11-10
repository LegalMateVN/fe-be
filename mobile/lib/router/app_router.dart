import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../l10n/generated/app_localizations.dart';
import '../models/auth_user.dart';
import '../screens/auth/forgot_password_screen.dart';
import '../screens/auth/login_screen.dart';
import '../screens/auth/register_screen.dart';
import '../screens/client/client_account_screen.dart';
import '../screens/client/client_home_screen.dart';
import '../screens/client/client_shell.dart';
import '../screens/common/placeholder_screen.dart';
import '../screens/common/splash_screen.dart';
import '../screens/lawyer/lawyer_account_screen.dart';
import '../screens/lawyer/lawyer_shell.dart';
import '../screens/lawyers/lawyer_profile_screen.dart';
import '../screens/lawyers/lawyer_search_screen.dart';
import '../screens/assistant/assistant_screen.dart';
import '../state/auth_state.dart';

abstract final class Routes {
  static const splash = '/splash';
  static const login = '/login';
  static const register = '/register';
  static const forgotPassword = '/forgot-password';

  // Client area: public like the web's client pages, sign-in only where an
  // account is needed.
  static const home = '/';
  static const lawyers = '/lawyers';
  static const assistant = '/assistant';
  static const consultations = '/consultations';
  static const account = '/account';

  // Lawyer area, lawyers only (the web's /lawyer/*).
  static const lawyerArea = '/lawyer';
  static const lawyerConsultations = '/lawyer/consultations';
  static const lawyerMessages = '/lawyer/messages';
  static const lawyerEarnings = '/lawyer/earnings';
  static const lawyerAccount = '/lawyer/account';

  static const authPages = {login, register, forgotPassword};

  // A lawyer's public profile, full screen over the client tabs.
  static String lawyerProfile(String slug) =>
      '$lawyers/${Uri.encodeComponent(slug)}';
}

// Keeps each role in its own area, as the web's portals do
// (phase2-data-model.md §2): a lawyer never sees the client menu and a
// client never sees the lawyer area. Admins never get a session in the app.
String? redirectFor(AuthState auth, String location) {
  if (auth is AuthRestoring) {
    return location == Routes.splash ? null : Routes.splash;
  }

  final inLawyerArea =
      location == Routes.lawyerArea ||
      location.startsWith('${Routes.lawyerArea}/');
  final onAuthPage = Routes.authPages.contains(location);

  switch (auth) {
    case SignedIn(user: AuthUser(role: UserRole.lawyer)):
      if (location == Routes.lawyerArea || !inLawyerArea) {
        return Routes.lawyerConsultations;
      }
      return null;
    case SignedIn():
      return inLawyerArea || onAuthPage || location == Routes.splash
          ? Routes.home
          : null;
    case SignedOut():
      if (inLawyerArea) return Routes.login;
      return location == Routes.splash ? Routes.home : null;
    case AuthRestoring():
      return null;
  }
}

final routerProvider = Provider<GoRouter>((ref) {
  final auth = ValueNotifier<AuthState>(ref.read(authControllerProvider));
  ref.listen(authControllerProvider, (_, next) => auth.value = next);

  final router = GoRouter(
    initialLocation: Routes.splash,
    refreshListenable: auth,
    redirect: (context, state) =>
        redirectFor(auth.value, state.matchedLocation),
    routes: [
      GoRoute(path: Routes.splash, builder: (_, _) => const SplashScreen()),
      GoRoute(path: Routes.login, builder: (_, _) => const LoginScreen()),
      GoRoute(path: Routes.register, builder: (_, _) => const RegisterScreen()),
      GoRoute(
        path: Routes.forgotPassword,
        builder: (_, _) => const ForgotPasswordScreen(),
      ),
      GoRoute(
        path: '${Routes.lawyers}/:slug',
        builder: (_, state) =>
            LawyerProfileScreen(slug: state.pathParameters['slug']!),
      ),
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) => ClientShell(shell: shell),
        branches: [
          _branch(Routes.home, (_) => const ClientHomeScreen()),
          _branch(Routes.lawyers, (_) => const LawyerSearchScreen()),
          _branch(Routes.assistant, (_) => const AssistantScreen()),
          _branch(
            Routes.consultations,
            (l10n) => PlaceholderScreen(
              title: l10n.tabConsultations,
              requiresSignIn: true,
            ),
          ),
          _branch(Routes.account, (_) => const ClientAccountScreen()),
        ],
      ),
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) => LawyerShell(shell: shell),
        branches: [
          _branch(
            Routes.lawyerConsultations,
            (l10n) => PlaceholderScreen(title: l10n.tabConsultations),
          ),
          _branch(
            Routes.lawyerMessages,
            (l10n) => PlaceholderScreen(title: l10n.tabMessages),
          ),
          _branch(
            Routes.lawyerEarnings,
            (l10n) => PlaceholderScreen(title: l10n.tabEarnings),
          ),
          _branch(Routes.lawyerAccount, (_) => const LawyerAccountScreen()),
        ],
      ),
    ],
  );
  ref.onDispose(() {
    router.dispose();
    auth.dispose();
  });
  return router;
});

StatefulShellBranch _branch(
  String path,
  Widget Function(AppLocalizations l10n) screen,
) => StatefulShellBranch(
  routes: [
    GoRoute(
      path: path,
      builder: (context, _) => screen(AppLocalizations.of(context)),
    ),
  ],
);
