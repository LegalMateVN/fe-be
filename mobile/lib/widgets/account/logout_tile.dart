import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/auth_state.dart';
import '../ui/dialogs.dart';
import '../ui/menu_tile.dart';

// "Log out", asked first.
class LogoutTile extends ConsumerWidget {
  const LogoutTile({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    return MenuTile(
      key: const Key('account.logout'),
      icon: Icons.logout_rounded,
      title: l10n.signOut,
      destructive: true,
      onTap: () async {
        final confirmed = await showConfirmDialog(
          context,
          title: l10n.signOutTitle,
          message: l10n.signOutBody,
          confirmLabel: l10n.signOut,
          cancelLabel: l10n.cancel,
          destructive: true,
        );
        if (confirmed) {
          await ref.read(authControllerProvider.notifier).logout();
        }
      },
    );
  }
}
