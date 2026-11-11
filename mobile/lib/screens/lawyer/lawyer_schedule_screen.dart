import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../common/coming_soon_screen.dart';

// The lawyer's open hours (mobile-app.md §8.3, step 8b, Hoàng).
// Placeholder until that step replaces this file's body.
class LawyerScheduleScreen extends StatelessWidget {
  const LawyerScheduleScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ComingSoonScreen(
      title: l10n.lawyerScheduleTitle,
      icon: Icons.calendar_month_outlined,
      pushed: true,
    );
  }
}
