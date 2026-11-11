import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../common/coming_soon_screen.dart';

// One consultation of the lawyer (mobile-app.md §8.3, step 8a, Hoàng).
// Placeholder until that step replaces this file's body.
class LawyerConsultationDetailScreen extends StatelessWidget {
  const LawyerConsultationDetailScreen({super.key, required this.slug});

  final String slug;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ComingSoonScreen(
      title: l10n.consultationDetailTitle,
      icon: Icons.event_note_outlined,
      pushed: true,
    );
  }
}
