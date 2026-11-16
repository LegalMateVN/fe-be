import 'package:go_router/go_router.dart';

import '../../screens/auth/reset_password_screen.dart';
import '../routes.dart';
import '../slide_route.dart';

// Hùng (mobile-app.md §11, step 10): the pages links from outside the app
// open (state/deep_link_state.dart hands them to the router).
final deepLinkRoutes = <RouteBase>[
  slideRoute(
    path: Routes.resetPassword,
    builder: (_, state) =>
        ResetPasswordScreen(token: state.uri.queryParameters['token'] ?? ''),
  ),
];

// The app's page for a link that opened it, or null for a link it has no
// page for. Two kinds of link arrive:
//  - the web's own URLs (App Links on the web's domain): the emails link to
//    FRONTEND_URL/reset-password?token=..., the confirmation email ends on
//    FRONTEND_URL/login?verified=1 (or /lawyer/login), and the web's top-up
//    result is /wallet/topups/:orderCode;
//  - the app's scheme, legalmate://<same path>, plus
//    legalmate://topup-result/:orderCode, where the gateway returns to the
//    app (the backend's APP_TOPUP_RETURN_URL). With a custom scheme the
//    first part of the path is the URI's host.
// Which web hosts reach the app is decided by the platform (the intent
// filters, the associated domains), so any host is read the same.
String? deepLinkLocation(Uri link) {
  final List<String> segments;
  switch (link.scheme) {
    case 'legalmate':
      segments = [
        if (link.host.isNotEmpty) link.host,
        ...link.pathSegments,
      ].where((segment) => segment.isNotEmpty).toList();
    case 'http' || 'https':
      segments = link.pathSegments.where((s) => s.isNotEmpty).toList();
    default:
      return null;
  }
  final query = link.queryParameters;
  return switch (segments) {
    ['topup-result', final orderCode] ||
    [
      'wallet',
      'topups',
      final orderCode,
    ] => Routes.topupResult(orderCode, gatewayQuery: query),
    ['reset-password'] => Routes.resetPasswordWith(query['token'] ?? ''),
    ['login'] || ['lawyer', 'login'] =>
      query['verified'] == '1' ? Routes.loginVerified : Routes.login,
    _ => null,
  };
}
