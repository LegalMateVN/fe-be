import 'package:go_router/go_router.dart';

import '../../models/account.dart';
import '../../models/auth_user.dart';
import '../../screens/wallet/bank_accounts_screen.dart';
import '../../screens/wallet/topup_result_screen.dart';
import '../../screens/wallet/topup_screen.dart';
import '../../screens/wallet/wallet_screen.dart';
import '../../screens/wallet/withdraw_screen.dart';
import '../routes.dart';
import '../slide_route.dart';

// Hùng (mobile-app.md §11): the wallet pages, for both roles (/me/*).
final walletRoutes = <RouteBase>[
  slideRoute(path: Routes.wallet, builder: (_, _) => const WalletScreen()),
  slideRoute(path: Routes.walletTopup, builder: (_, _) => const TopupScreen()),
  slideRoute(
    path: Routes.topupResultPattern,
    builder: (_, state) => TopupResultScreen(
      orderCode: state.pathParameters['orderCode']!,
      gatewayQuery: state.uri.queryParameters,
    ),
  ),
  slideRoute(path: Routes.withdraw, builder: (_, _) => const WithdrawScreen()),
  slideRoute(
    path: Routes.bankAccounts,
    builder: (_, _) => const BankAccountsScreen(),
  ),
];

// Where tapping a top-up / withdrawal notification goes, or null to only
// mark it read: the wallet for a top-up, the withdrawal list (with its
// status and the admin's note) for a withdrawal. Same pages for both roles.
String? walletNotificationTarget(AppNotification notification, UserRole role) =>
    switch (notification.type) {
      'topup_succeeded' => Routes.wallet,
      'withdrawal_paid' ||
      'withdrawal_rejected' ||
      'withdrawal_transfer_failed' => Routes.withdraw,
      _ => null,
    };
