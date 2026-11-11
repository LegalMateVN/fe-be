import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../l10n/generated/app_localizations.dart';
import '../screens/account/account_screen.dart';
import '../screens/account/change_password_screen.dart';
import '../screens/account/delete_account_screen.dart';
import '../screens/account/profile_screen.dart';
import '../screens/account/settings_screen.dart';
import '../screens/notifications/notifications_screen.dart';
import '../screens/assistant/assistant_screen.dart';
import '../screens/auth/forgot_password_screen.dart';
import '../screens/auth/login_screen.dart';
import '../screens/auth/register_screen.dart';
import '../screens/client/client_home_screen.dart';
import '../screens/assistant/document_viewer_screen.dart';
import '../screens/common/coming_soon_screen.dart';
import '../screens/common/splash_screen.dart';
import '../screens/lawyer/lawyer_home_screen.dart';
import '../screens/lawyers/lawyer_profile_screen.dart';
import '../screens/lawyers/lawyer_search_screen.dart';
import '../state/auth_state.dart';
import '../widgets/layout/client_shell.dart';
import '../widgets/layout/lawyer_shell.dart';
import 'redirect.dart';
import 'routes.dart';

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
      GoRoute(path: Routes.profile, builder: (_, _) => const ProfileScreen()),
      GoRoute(
        path: Routes.changePassword,
        builder: (_, _) => const ChangePasswordScreen(),
      ),
      GoRoute(
        path: Routes.deleteAccount,
        builder: (_, _) => const DeleteAccountScreen(),
      ),
      GoRoute(path: Routes.settings, builder: (_, _) => const SettingsScreen()),
      GoRoute(
        path: Routes.notifications,
        builder: (_, _) => const NotificationsScreen(),
      ),
      GoRoute(
        path: Routes.documentViewer,
        builder: (_, state) => DocumentViewerScreen(
          documentId: int.parse(state.pathParameters['id']!),
          page: int.tryParse(state.uri.queryParameters['page'] ?? ''),
          title: state.uri.queryParameters['title'],
        ),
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
            (l10n) => ComingSoonScreen(
              title: l10n.tabConsultations,
              icon: Icons.event_note_outlined,
              requiresSignIn: true,
            ),
          ),
          _branch(Routes.account, (_) => const AccountScreen()),
        ],
      ),
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) => LawyerShell(shell: shell),
        branches: [
          _branch(Routes.lawyerHome, (_) => const LawyerHomeScreen()),
          _branch(
            Routes.lawyerConsultations,
            (l10n) => ComingSoonScreen(
              title: l10n.tabConsultations,
              icon: Icons.event_note_outlined,
            ),
          ),
          _branch(
            Routes.lawyerMessages,
            (l10n) => ComingSoonScreen(
              title: l10n.tabMessages,
              icon: Icons.chat_bubble_outline_rounded,
            ),
          ),
          _branch(
            Routes.lawyerEarnings,
            (l10n) => ComingSoonScreen(
              title: l10n.tabEarnings,
              icon: Icons.account_balance_wallet_outlined,
            ),
          ),
          _branch(Routes.lawyerAccount, (_) => const AccountScreen()),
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
