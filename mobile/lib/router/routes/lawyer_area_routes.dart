import 'package:go_router/go_router.dart';

import '../../models/account.dart';
import '../../models/auth_user.dart';
import '../../screens/lawyer/lawyer_consultation_detail_screen.dart';
import '../../screens/lawyer/lawyer_practice_screen.dart';
import '../../screens/lawyer/lawyer_preview_screen.dart';
import '../../screens/lawyer/lawyer_schedule_screen.dart';
import '../../screens/lawyer/lawyer_services_screen.dart';
import '../routes.dart';

// Hoàng (mobile-app.md §11): the lawyer area's pushed pages. Its tabs are
// branches in app_router.dart (LawyerConsultationsScreen,
// LawyerEarningsScreen).
final lawyerAreaRoutes = <RouteBase>[
  GoRoute(
    path: Routes.lawyerConsultationPattern,
    builder: (_, state) =>
        LawyerConsultationDetailScreen(slug: state.pathParameters['slug']!),
  ),
  GoRoute(
    path: Routes.lawyerServices,
    builder: (_, _) => const LawyerServicesScreen(),
  ),
  GoRoute(
    path: Routes.lawyerSchedule,
    builder: (_, _) => const LawyerScheduleScreen(),
  ),
  GoRoute(
    path: Routes.lawyerPractice,
    builder: (_, _) => const LawyerPracticeScreen(),
  ),
  GoRoute(
    path: Routes.lawyerPreview,
    builder: (_, _) => const LawyerPreviewScreen(),
  ),
];

// Where tapping a consultation / verification / review / dispute
// notification goes for a lawyer, or null to only mark it read.
String? lawyerAreaNotificationTarget(
  AppNotification notification,
  UserRole role,
) => null;
