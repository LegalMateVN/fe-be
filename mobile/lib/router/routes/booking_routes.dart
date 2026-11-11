import 'package:go_router/go_router.dart';

import '../../models/account.dart';
import '../../models/auth_user.dart';
import '../../models/booking.dart';
import '../../screens/booking/booking_screen.dart';
import '../../screens/consultations/consultation_detail_screen.dart';
import '../routes.dart';

// Hoàng (mobile-app.md §11): the client's booking and consultation pages,
// pushed over the client tabs. The consultations tab itself is a branch in
// app_router.dart showing ConsultationsScreen.
final bookingRoutes = <RouteBase>[
  GoRoute(
    path: Routes.bookingPattern,
    builder: (_, state) => BookingScreen(
      slug: state.pathParameters['slug']!,
      prefill: BookingPrefill.fromQuery(state.uri.queryParameters),
    ),
  ),
  GoRoute(
    path: Routes.consultationPattern,
    builder: (_, state) =>
        ConsultationDetailScreen(slug: state.pathParameters['slug']!),
  ),
];

// Where tapping a booking / consultation / review / report notification
// goes for a client, or null to stay on the list (only mark it read).
String? bookingNotificationTarget(
  AppNotification notification,
  UserRole role,
) => null;
