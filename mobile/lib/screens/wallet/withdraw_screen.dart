import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../common/coming_soon_screen.dart';

// Withdraw to a bank account (mobile-app.md §8.2, step 5, Hùng).
// Placeholder until that step replaces this file's body.
class WithdrawScreen extends StatelessWidget {
  const WithdrawScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ComingSoonScreen(
      title: l10n.withdrawTitle,
      icon: Icons.payments_outlined,
      pushed: true,
    );
  }
}
