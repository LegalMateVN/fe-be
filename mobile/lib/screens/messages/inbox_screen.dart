import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/auth_state.dart';
import '../../widgets/auth/sign_in_prompt.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/layout/list_page_scaffold.dart';
import '../../widgets/messenger/inbox_view.dart';

// The inbox: pushed for clients, the messages tab for lawyers
// (mobile-app.md §8.2, step 6).
class InboxScreen extends ConsumerWidget {
  const InboxScreen({super.key, this.pushed = false});

  // True when pushed over the client tabs, false as the lawyer's tab.
  final bool pushed;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final signedIn = ref.watch(authControllerProvider) is SignedIn;
    final body = signedIn
        ? const InboxView()
        : const SignInPrompt(icon: Icons.chat_bubble_outline_rounded);
    return pushed
        ? DetailScaffold(title: l10n.tabMessages, body: body)
        : ListPageScaffold(title: l10n.tabMessages, body: body);
  }
}
