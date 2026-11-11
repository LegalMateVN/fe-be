import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../common/coming_soon_screen.dart';

// Wallet balance and transactions (mobile-app.md §8.2, step 5, Hùng).
// Placeholder until that step replaces this file's body.
class WalletScreen extends StatelessWidget {
  const WalletScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ComingSoonScreen(
      title: l10n.walletTitle,
      icon: Icons.account_balance_wallet_outlined,
      pushed: true,
    );
  }
}
