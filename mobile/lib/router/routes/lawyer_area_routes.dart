import 'package:go_router/go_router.dart';

import '../../models/account.dart';
import '../../models/auth_user.dart';
import '../../screens/lawyer/lawyer_assistant_screen.dart';
import '../../screens/lawyer/lawyer_consultation_detail_screen.dart';
import '../../screens/lawyer/lawyer_practice_screen.dart';
import '../../screens/lawyer/lawyer_preview_screen.dart';
import '../../screens/lawyer/lawyer_schedule_screen.dart';
import '../../screens/lawyer/lawyer_service_form_screen.dart';
import '../../screens/lawyer/lawyer_services_screen.dart';
import '../routes.dart';
import '../slide_route.dart';

// Hoàng (mobile-app.md §11): the lawyer area's pushed pages. Its tabs are
// branches in app_router.dart (LawyerConsultationsScreen,
// LawyerEarningsScreen).
final lawyerAreaRoutes = <RouteBase>[
  slideRoute(
    path: Routes.lawyerConsultationPattern,
    builder: (_, state) =>
        LawyerConsultationDetailScreen(slug: state.pathParameters['slug']!),
  ),
  slideRoute(
    path: Routes.lawyerServices,
    builder: (_, _) => const LawyerServicesScreen(),
  ),
  slideRoute(
    path: Routes.lawyerServiceNew,
    builder: (_, _) => const LawyerServiceFormScreen(),
  ),
  slideRoute(
    path: Routes.lawyerServiceEditPattern,
    builder: (_, state) => LawyerServiceFormScreen(
      serviceId: int.tryParse(state.pathParameters['id'] ?? ''),
    ),
  ),
  slideRoute(
    path: Routes.lawyerSchedule,
    builder: (_, _) => const LawyerScheduleScreen(),
  ),
  slideRoute(
    path: Routes.lawyerPractice,
    builder: (_, _) => const LawyerPracticeScreen(),
  ),
  slideRoute(
    path: Routes.lawyerPreview,
    builder: (_, _) => const LawyerPreviewScreen(),
  ),
  slideRoute(
    path: Routes.lawyerAssistant,
    builder: (_, _) => const LawyerAssistantScreen(),
  ),
];

// The types that open the lawyer's consultation, as the web's bell: a
// message or a missed call opens the room instead (Hùng's
// messagingNotificationTarget), unless the row is older than its
// conversationSlug.
const _consultationTypes = {
  'instant_request_incoming',
  'report_resolved',
  'summary_required',
  'review_received',
  'review_updated',
};

// The profile review's answers open the practice page, as the web's bell.
const _practiceTypes = {
  'verification_approved',
  'verification_rejected',
  'credential_update_approved',
  'credential_update_rejected',
};

// Where tapping a consultation / review / dispute / profile review
// notification goes for a lawyer, or null to leave it to the other
// workstreams' files.
String? lawyerAreaNotificationTarget(
  AppNotification notification,
  UserRole role,
) {
  final type = notification.type;
  if (_practiceTypes.contains(type)) return Routes.lawyerPractice;
  // The new-lawyer fee's notices open the services, where the lawyer
  // sees what they receive (as the web's bell).
  if (type.startsWith('new_lawyer_fee_') || type.startsWith('fee_promotion_')) {
    return Routes.lawyerServices;
  }
  final data = notification.data;
  final slug = data['consultationSlug'];
  final room = data['conversationSlug'];
  final oldChatRow =
      (type == 'new_message' || type == 'call_missed') &&
      (room is! String || room.isEmpty);
  final aboutConsultation =
      type.startsWith('consultation_') ||
      type.startsWith('dispute_') ||
      _consultationTypes.contains(type) ||
      oldChatRow;
  return aboutConsultation && slug is String && slug.isNotEmpty
      ? Routes.lawyerConsultation(slug)
      : null;
}
