import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../common/coming_soon_screen.dart';

// The lawyer's practice profile (mobile-app.md §8.3, step 8c, Hoàng).
// Placeholder until that step replaces this file's body.
class LawyerPracticeScreen extends StatelessWidget {
  const LawyerPracticeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ComingSoonScreen(
      title: l10n.lawyerPracticeTitle,
      icon: Icons.workspace_premium_outlined,
      pushed: true,
    );
  }
}
