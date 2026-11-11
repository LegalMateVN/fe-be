import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/auth_state.dart';
import '../../widgets/auth/sign_in_prompt.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/layout/list_page_scaffold.dart';
import '../../widgets/ui/state_views.dart';

// A tab or a pushed page whose screen comes in a later step of
// mobile-app.md §9. `pushed` pages get the back button of DetailScaffold.
class ComingSoonScreen extends ConsumerWidget {
  const ComingSoonScreen({
    super.key,
    required this.title,
    required this.icon,
    this.requiresSignIn = false,
    this.pushed = false,
  });

  final String title;
  final IconData icon;
  final bool requiresSignIn;
  final bool pushed;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final signedIn = ref.watch(authControllerProvider) is SignedIn;
    final body = requiresSignIn && !signedIn
        ? SignInPrompt(icon: icon)
        : EmptyState(
            icon: icon,
            title: l10n.comingSoonTitle,
            message: l10n.comingSoon,
          );
    return pushed
        ? DetailScaffold(title: title, body: body)
        : ListPageScaffold(title: title, body: body);
  }
}
