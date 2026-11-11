import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../common/coming_soon_screen.dart';

// Top up through PayOS / MoMo (mobile-app.md §8.2, step 5, Hùng).
// Placeholder until that step replaces this file's body.
class TopupScreen extends StatelessWidget {
  const TopupScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ComingSoonScreen(
      title: l10n.walletTopupTitle,
      icon: Icons.add_card_outlined,
      pushed: true,
    );
  }
}
