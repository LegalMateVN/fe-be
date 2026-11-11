import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../common/coming_soon_screen.dart';

// One conversation, for both roles (mobile-app.md §8.2, step 6, Hùng).
// Placeholder until that step replaces this file's body.
class ConversationScreen extends StatelessWidget {
  const ConversationScreen({super.key, required this.slug});

  final String slug;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ComingSoonScreen(
      title: l10n.tabMessages,
      icon: Icons.chat_bubble_outline_rounded,
      pushed: true,
    );
  }
}
