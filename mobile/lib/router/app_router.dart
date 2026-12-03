import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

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
import '../screens/consultations/consultations_screen.dart';
import '../screens/assistant/answer_pdf_screen.dart';
import '../screens/guide/guide_screen.dart';
import '../screens/guide/guide_topic_screen.dart';
import '../screens/invoices/invoice_pdf_screen.dart';
import '../screens/assistant/document_viewer_screen.dart';
import '../screens/legal/legal_document_screen.dart';
import '../screens/legal/legal_documents_screen.dart';
import '../screens/common/splash_screen.dart';
import '../screens/lawyer/lawyer_consultations_screen.dart';
import '../screens/lawyer/lawyer_earnings_screen.dart';
import '../screens/lawyer/lawyer_home_screen.dart';
import '../screens/lawyers/lawyer_profile_screen.dart';
import '../screens/lawyers/lawyer_reviews_screen.dart';
import '../screens/lawyers/lawyer_search_screen.dart';
import '../screens/messages/inbox_screen.dart';
import '../l10n/generated/app_localizations.dart';
import '../state/auth_state.dart';
import '../widgets/auth/signed_out_dialog.dart';
import '../widgets/layout/client_shell.dart';
import '../widgets/layout/lawyer_shell.dart';
import 'redirect.dart';
import 'routes/booking_routes.dart';
import 'routes/deep_link_routes.dart';
import 'routes/lawyer_area_routes.dart';
import 'routes/messaging_routes.dart';
import 'routes/wallet_routes.dart';
import 'routes.dart';
import '../widgets/layout/sliding_branches.dart';
import 'slide_route.dart';

extension CurrentPath on GoRouter {
  // The path of the page on top. currentConfiguration.uri keeps the
  // location the stack was built from: a page opened with push (a chat
  // room from a notification, the call screen) is not in it.
  String get currentPath {
    final config = routerDelegate.currentConfiguration;
    if (config.isEmpty) return config.uri.path;
    final top = config.last;
    return top is ImperativeRouteMatch ? top.matches.uri.path : config.uri.path;
  }

  // Whether a page opened with push, anywhere in the stack, has a path
  // that passes `test` (the call screen under the room it opened).
  bool hasPushed(bool Function(String path) test) =>
      routerDelegate.currentConfiguration.matches.any(
        (match) =>
            match is ImperativeRouteMatch && test(match.matches.uri.path),
      );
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
      slideRoute(path: Routes.splash, builder: (_, _) => const SplashScreen()),
      slideRoute(
        path: Routes.login,
        builder: (_, state) =>
            LoginScreen(verified: state.uri.queryParameters['verified'] == '1'),
      ),
      slideRoute(
        path: Routes.register,
        builder: (_, _) => const RegisterScreen(),
      ),
      slideRoute(
        path: Routes.forgotPassword,
        builder: (_, _) => const ForgotPasswordScreen(),
      ),
      slideRoute(
        path: Routes.profile,
        builder: (_, _) => const ProfileScreen(),
      ),
      slideRoute(
        path: Routes.changePassword,
        builder: (_, _) => const ChangePasswordScreen(),
      ),
      slideRoute(
        path: Routes.deleteAccount,
        builder: (_, _) => const DeleteAccountScreen(),
      ),
      slideRoute(
        path: Routes.settings,
        builder: (_, _) => const SettingsScreen(),
      ),
      slideRoute(
        path: Routes.notifications,
        builder: (_, _) => const NotificationsScreen(),
      ),
      slideRoute(
        path: Routes.documentViewer,
        builder: (_, state) => DocumentViewerScreen(
          documentId: int.parse(state.pathParameters['id']!),
          page: int.tryParse(state.uri.queryParameters['page'] ?? ''),
          title: state.uri.queryParameters['title'],
        ),
      ),
      slideRoute(
        path: Routes.legalDocumentPattern,
        builder: (_, state) =>
            LegalDocumentScreen(slug: state.pathParameters['slug']!),
      ),
      slideRoute(
        path: Routes.legalDocuments,
        builder: (_, _) => const LegalDocumentsScreen(),
      ),
      slideRoute(path: Routes.guide, builder: (_, _) => const GuideScreen()),
      slideRoute(
        path: Routes.guideTopicPattern,
        builder: (_, state) =>
            GuideTopicScreen(slug: state.pathParameters['slug']!),
      ),
      slideRoute(
        path: Routes.answerPdfViewer,
        builder: (_, state) => AnswerPdfScreen(
          sessionId: int.parse(state.pathParameters['sessionId']!),
          messageId: state.pathParameters['messageId']!,
          title: state.uri.queryParameters['title'],
        ),
      ),
      slideRoute(
        path: Routes.invoicePdfViewer,
        builder: (_, state) => InvoicePdfScreen(
          lookupCode: state.pathParameters['code']!,
          title: state.uri.queryParameters['title'],
        ),
      ),
      slideRoute(
        path: '${Routes.lawyers}/:slug',
        builder: (_, state) =>
            LawyerProfileScreen(slug: state.pathParameters['slug']!),
      ),
      slideRoute(
        path: Routes.lawyerReviewsPattern,
        builder: (_, state) => LawyerReviewsScreen(
          slug: state.pathParameters['slug']!,
          rating: int.tryParse(state.uri.queryParameters['rating'] ?? ''),
        ),
      ),
      // One list per workstream (mobile-app.md §11): add pages there, not
      // here.
      ...bookingRoutes,
      ...lawyerAreaRoutes,
      ...walletRoutes,
      ...messagingRoutes,
      ...deepLinkRoutes,
      StatefulShellRoute(
        builder: (_, _, shell) => ClientShell(shell: shell),
        navigatorContainerBuilder: _slidingTabs,
        branches: [
          _branch(Routes.home, const ClientHomeScreen()),
          _branch(Routes.lawyers, const LawyerSearchScreen()),
          _branch(Routes.assistant, const AssistantScreen()),
          _branch(Routes.consultations, const ConsultationsScreen()),
          _branch(Routes.account, const AccountScreen()),
        ],
      ),
      StatefulShellRoute(
        builder: (_, _, shell) => LawyerShell(shell: shell),
        navigatorContainerBuilder: _slidingTabs,
        branches: [
          _branch(Routes.lawyerHome, const LawyerHomeScreen()),
          _branch(
            Routes.lawyerConsultations,
            const LawyerConsultationsScreen(),
          ),
          _branch(Routes.lawyerMessages, const InboxScreen()),
          _branch(Routes.lawyerEarnings, const LawyerEarningsScreen()),
          _branch(Routes.lawyerAccount, const AccountScreen()),
        ],
      ),
    ],
  );
  ref.listen(authControllerProvider, (previous, next) {
    if (!signedOutWithNotice(previous, next)) return;
    final notice = (next as SignedOut).notice!;
    // After the redirect this change triggers (the lawyer area goes to the
    // sign-in screen, the public client area stays put): why, in a dialog
    // over whatever is open, and its button leads to the sign-in screen.
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      final context = router.routerDelegate.navigatorKey.currentContext;
      if (context == null) return;
      final l10n = AppLocalizations.of(context);
      await showSignedOutDialog(
        context,
        title: l10n.sessionEndedTitle,
        message: notice,
        signInLabel: l10n.sessionEndedSignIn,
      );
      if (router.currentPath != Routes.login) router.push(Routes.login);
    });
  });
  ref.onDispose(() {
    router.dispose();
    auth.dispose();
  });
  return router;
});

// Tabs switch with a sideways slide, like pushed pages (SlidingBranches).
Widget _slidingTabs(
  BuildContext context,
  StatefulNavigationShell shell,
  List<Widget> children,
) => SlidingBranches(currentIndex: shell.currentIndex, children: children);

StatefulShellBranch _branch(String path, Widget screen) => StatefulShellBranch(
  routes: [slideRoute(path: path, builder: (_, _) => screen)],
);
