import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../common/coming_soon_screen.dart';

// Preview of the lawyer's public page (mobile-app.md §8.3, step 8c, Hoàng).
// Placeholder until that step replaces this file's body.
class LawyerPreviewScreen extends StatelessWidget {
  const LawyerPreviewScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ComingSoonScreen(
      title: l10n.lawyerPreviewTitle,
      icon: Icons.visibility_outlined,
      pushed: true,
    );
  }
}
