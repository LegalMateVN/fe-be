import '../models/account.dart';
import '../models/auth_user.dart';
import 'routes/booking_routes.dart';
import 'routes/lawyer_area_routes.dart';
import 'routes/messaging_routes.dart';
import 'routes/wallet_routes.dart';

// The page a notification opens when tapped, as the web's notification
// bell links it; null keeps the user on the list. Each workstream answers
// for its own types in its routes file (mobile-app.md §11), so this file
// stays as it is.
String? notificationTarget(AppNotification notification, UserRole role) =>
    switch (role) {
      UserRole.lawyer => lawyerAreaNotificationTarget(notification, role),
      _ => bookingNotificationTarget(notification, role),
    } ??
    walletNotificationTarget(notification, role) ??
    messagingNotificationTarget(notification, role);
