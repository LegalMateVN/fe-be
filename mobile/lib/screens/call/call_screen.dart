import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../common/coming_soon_screen.dart';

// A voice / video call (mobile-app.md §8.2, step 7, Hùng).
// Placeholder until that step replaces this file's body.
class CallScreen extends StatelessWidget {
  const CallScreen({super.key, required this.conversationSlug});

  final String conversationSlug;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ComingSoonScreen(
      title: l10n.callTitle,
      icon: Icons.call_outlined,
      pushed: true,
    );
  }
}
