import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../common/coming_soon_screen.dart';

// The client's consultations tab (mobile-app.md §8.2, step 4b, Hoàng).
// Placeholder until that step replaces this file's body.
class ConsultationsScreen extends StatelessWidget {
  const ConsultationsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ComingSoonScreen(
      title: l10n.tabConsultations,
      icon: Icons.event_note_outlined,
      requiresSignIn: true,
    );
  }
}
