import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../common/coming_soon_screen.dart';

// The lawyer's earnings tab (mobile-app.md §8.3, step 8d, Hoàng).
// Placeholder until that step replaces this file's body.
class LawyerEarningsScreen extends StatelessWidget {
  const LawyerEarningsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ComingSoonScreen(
      title: l10n.tabEarnings,
      icon: Icons.account_balance_wallet_outlined,
    );
  }
}
