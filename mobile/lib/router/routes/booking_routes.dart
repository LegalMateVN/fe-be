import 'package:go_router/go_router.dart';

import '../../models/account.dart';
import '../../models/auth_user.dart';
import '../../models/booking.dart';
import '../../screens/booking/booking_screen.dart';
import '../../screens/consultations/consultation_detail_screen.dart';
import '../../screens/vouchers/voucher_wallet_screen.dart';
import '../routes.dart';
import '../slide_route.dart';

// Hoàng (mobile-app.md §11): the client's booking and consultation pages,
// pushed over the client tabs. The consultations tab itself is a branch in
// app_router.dart showing ConsultationsScreen.
final bookingRoutes = <RouteBase>[
  slideRoute(
    path: Routes.bookingPattern,
    builder: (_, state) => BookingScreen(
      slug: state.pathParameters['slug']!,
      prefill: BookingPrefill.fromQuery(state.uri.queryParameters),
    ),
  ),
  slideRoute(
    path: Routes.consultationPattern,
    builder: (_, state) =>
        ConsultationDetailScreen(slug: state.pathParameters['slug']!),
  ),
  slideRoute(
    path: Routes.vouchers,
    builder: (_, _) => const VoucherWalletScreen(),
  ),
];

// Where tapping a booking / consultation / review / report notification
// goes for a client, or null to stay on the list (only mark it read): the
// consultation's page, as the web's notification bell links them. Messages
// and missed calls are Hùng's (messaging_routes.dart).
String? bookingNotificationTarget(AppNotification notification, UserRole role) {
  final type = notification.type;
  // A voucher the admin handed out: the voucher wallet.
  if (type == 'voucher_granted') return Routes.vouchers;
  final slug = notification.data['consultationSlug'];
  final aboutConsultation =
      type.startsWith('consultation_') ||
      type.startsWith('dispute_') ||
      type == 'report_resolved';
  return aboutConsultation && slug is String && slug.isNotEmpty
      ? Routes.consultation(slug)
      : null;
}
