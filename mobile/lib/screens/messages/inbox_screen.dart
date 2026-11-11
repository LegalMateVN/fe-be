import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../common/coming_soon_screen.dart';

// The inbox: pushed for clients, the messages tab for lawyers
// (mobile-app.md §8.2, step 6, Hùng).
// Placeholder until that step replaces this file's body.
class InboxScreen extends StatelessWidget {
  const InboxScreen({super.key, this.pushed = false});

  // True when pushed over the client tabs, false as the lawyer's tab.
  final bool pushed;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ComingSoonScreen(
      title: l10n.tabMessages,
      icon: Icons.chat_bubble_outline_rounded,
      pushed: pushed,
    );
  }
}
