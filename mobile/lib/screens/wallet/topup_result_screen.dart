import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../common/coming_soon_screen.dart';

// The result of one top-up (mobile-app.md §8.2, step 5, Hùng).
// Placeholder until that step replaces this file's body.
class TopupResultScreen extends StatelessWidget {
  const TopupResultScreen({super.key, required this.orderCode});

  final String orderCode;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ComingSoonScreen(
      title: l10n.topupResultTitle,
      icon: Icons.receipt_long_outlined,
      pushed: true,
    );
  }
}
