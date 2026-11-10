import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import 'area_shell.dart';
import 'floating_nav_bar.dart';

// The client tabs (mobile-app.md §8.4).
class ClientShell extends StatelessWidget {
  const ClientShell({super.key, required this.shell});

  final StatefulNavigationShell shell;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return AreaShell(
      shell: shell,
      items: [
        NavItem(
          icon: Icons.home_outlined,
          activeIcon: Icons.home_rounded,
          label: l10n.tabHome,
        ),
        NavItem(
          icon: Icons.search_rounded,
          activeIcon: Icons.manage_search_rounded,
          label: l10n.tabLawyers,
        ),
        NavItem(
          icon: Icons.auto_awesome_outlined,
          activeIcon: Icons.auto_awesome,
          label: l10n.tabAssistantShort,
        ),
        NavItem(
          icon: Icons.event_note_outlined,
          activeIcon: Icons.event_note_rounded,
          label: l10n.tabConsultationsShort,
        ),
        NavItem(
          icon: Icons.person_outline_rounded,
          activeIcon: Icons.person_rounded,
          label: l10n.tabAccount,
        ),
      ],
    );
  }
}
