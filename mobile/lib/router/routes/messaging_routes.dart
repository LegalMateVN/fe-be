import 'package:go_router/go_router.dart';

import '../../models/account.dart';
import '../../models/auth_user.dart';
import '../../screens/call/call_screen.dart';
import '../../screens/messages/conversation_screen.dart';
import '../../screens/messages/inbox_screen.dart';
import '../routes.dart';
import '../slide_route.dart';

// Hùng (mobile-app.md §11): messages and calls, for both roles (/me/*).
// The lawyer's inbox is also the lawyerMessages tab in app_router.dart.
final messagingRoutes = <RouteBase>[
  slideRoute(
    path: Routes.messages,
    builder: (_, _) => const InboxScreen(pushed: true),
  ),
  slideRoute(
    path: Routes.conversationPattern,
    builder: (_, state) =>
        ConversationScreen(slug: state.pathParameters['slug']!),
  ),
  slideRoute(
    path: Routes.callPattern,
    builder: (_, state) => CallScreen(
      conversationSlug: state.pathParameters['slug']!,
      withVideo: state.uri.queryParameters['video'] == '1',
    ),
  ),
];

// Where tapping a message / missed call notification goes, as the web's
// bell: the room itself, or for rows stored before the backend sent
// conversationSlug, the consultation that links to it.
String? messagingNotificationTarget(
  AppNotification notification,
  UserRole role,
) {
  if (notification.type != 'new_message' &&
      notification.type != 'call_missed') {
    return null;
  }
  final conversation = notification.data['conversationSlug'];
  if (conversation is String && conversation.isNotEmpty) {
    return Routes.conversation(conversation);
  }
  final consultation = notification.data['consultationSlug'];
  if (consultation is! String || consultation.isEmpty) return null;
  return role == UserRole.lawyer
      ? Routes.lawyerConsultation(consultation)
      : Routes.consultation(consultation);
}
