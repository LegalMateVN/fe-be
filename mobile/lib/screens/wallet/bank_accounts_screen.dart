import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../common/coming_soon_screen.dart';

// The user's bank accounts (mobile-app.md §8.2, step 5, Hùng).
// Placeholder until that step replaces this file's body.
class BankAccountsScreen extends StatelessWidget {
  const BankAccountsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ComingSoonScreen(
      title: l10n.bankAccountsTitle,
      icon: Icons.account_balance_outlined,
      pushed: true,
    );
  }
}
