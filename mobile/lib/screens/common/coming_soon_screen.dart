import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/auth_state.dart';
import '../../widgets/auth/sign_in_prompt.dart';
import '../../widgets/layout/list_page_scaffold.dart';
import '../../widgets/ui/state_views.dart';

// A tab whose screens come in a later step of mobile-app.md §9.
class ComingSoonScreen extends ConsumerWidget {
  const ComingSoonScreen({
    super.key,
    required this.title,
    required this.icon,
    this.requiresSignIn = false,
  });

  final String title;
  final IconData icon;
  final bool requiresSignIn;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final signedIn = ref.watch(authControllerProvider) is SignedIn;
    return ListPageScaffold(
      title: title,
      body: requiresSignIn && !signedIn
          ? SignInPrompt(icon: icon)
          : EmptyState(
              icon: icon,
              title: l10n.comingSoonTitle,
              message: l10n.comingSoon,
            ),
    );
  }
}
