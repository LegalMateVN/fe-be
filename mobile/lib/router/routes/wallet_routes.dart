import 'package:go_router/go_router.dart';

import '../../models/account.dart';
import '../../models/auth_user.dart';
import '../../screens/wallet/bank_accounts_screen.dart';
import '../../screens/wallet/topup_result_screen.dart';
import '../../screens/wallet/topup_screen.dart';
import '../../screens/wallet/wallet_screen.dart';
import '../../screens/wallet/withdraw_screen.dart';
import '../routes.dart';

// Hùng (mobile-app.md §11): the wallet pages, for both roles (/me/*).
final walletRoutes = <RouteBase>[
  GoRoute(path: Routes.wallet, builder: (_, _) => const WalletScreen()),
  GoRoute(path: Routes.walletTopup, builder: (_, _) => const TopupScreen()),
  GoRoute(
    path: Routes.topupResultPattern,
    builder: (_, state) => TopupResultScreen(
      orderCode: state.pathParameters['orderCode']!,
      gatewayQuery: state.uri.queryParameters,
    ),
  ),
  GoRoute(path: Routes.withdraw, builder: (_, _) => const WithdrawScreen()),
  GoRoute(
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
      'withdrawal_paid' || 'withdrawal_rejected' => Routes.withdraw,
      _ => null,
    };
