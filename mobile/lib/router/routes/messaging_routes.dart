import 'package:go_router/go_router.dart';

import '../../models/account.dart';
import '../../models/auth_user.dart';
import '../../screens/call/call_screen.dart';
import '../../screens/messages/conversation_screen.dart';
import '../../screens/messages/inbox_screen.dart';
import '../routes.dart';

// Hùng (mobile-app.md §11): messages and calls, for both roles (/me/*).
// The lawyer's inbox is also the lawyerMessages tab in app_router.dart.
final messagingRoutes = <RouteBase>[
  GoRoute(
    path: Routes.messages,
    builder: (_, _) => const InboxScreen(pushed: true),
  ),
  GoRoute(
    path: Routes.conversationPattern,
    builder: (_, state) =>
        ConversationScreen(slug: state.pathParameters['slug']!),
  ),
  GoRoute(
    path: Routes.callPattern,
    builder: (_, state) =>
        CallScreen(conversationSlug: state.pathParameters['slug']!),
  ),
];

// Where tapping a message / missed call notification goes, or null to only
// mark it read.
String? messagingNotificationTarget(
  AppNotification notification,
  UserRole role,
) => null;
