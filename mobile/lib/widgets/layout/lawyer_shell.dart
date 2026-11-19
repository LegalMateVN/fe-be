import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/messaging_state.dart';
import '../lawyer/assistant_fab.dart';
import '../lawyer/instant_request_listener.dart';
import 'area_shell.dart';
import 'floating_nav_bar.dart';

// The lawyer tabs (mobile-app.md §8.4), never mixed with the client ones,
// with the round AI button over them (the clients have an AI tab instead).
class LawyerShell extends ConsumerWidget {
  const LawyerShell({super.key, required this.shell});

  final StatefulNavigationShell shell;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final unreadMessages = ref.watch(unreadMessagesProvider).value ?? 0;
    return InstantRequestListener(
      child: AreaShell(
        shell: shell,
        floatingActionButton: const AssistantFab(),
        items: [
          NavItem(
            icon: Icons.dashboard_outlined,
            activeIcon: Icons.dashboard_rounded,
            label: l10n.tabOverview,
          ),
          NavItem(
            icon: Icons.event_note_outlined,
            activeIcon: Icons.event_note_rounded,
            label: l10n.tabConsultationsShort,
          ),
          NavItem(
            icon: Icons.chat_bubble_outline_rounded,
            activeIcon: Icons.chat_bubble_rounded,
            label: l10n.tabMessages,
            badge: unreadMessages,
          ),
          NavItem(
            icon: Icons.account_balance_wallet_outlined,
            activeIcon: Icons.account_balance_wallet_rounded,
            label: l10n.tabEarnings,
          ),
          NavItem(
            icon: Icons.person_outline_rounded,
            activeIcon: Icons.person_rounded,
            label: l10n.tabAccount,
          ),
        ],
      ),
    );
  }
}
