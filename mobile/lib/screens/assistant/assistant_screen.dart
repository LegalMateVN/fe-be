import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/assistant_state.dart';
import '../../state/auth_state.dart';
import '../../widgets/assistant/assistant_conversation.dart';
import '../../widgets/assistant/assistant_welcome.dart';
import '../../widgets/assistant/chat_sessions_drawer.dart';
import '../../widgets/auth/sign_in_prompt.dart';
import '../../widgets/layout/list_page_scaffold.dart';
import '../../widgets/ui/circle_icon_button.dart';

// The AI legal assistant (the web's /assistant): conversations in a
// drawer, the answer streaming in with its sources, lawyer suggestions
// under it. Needs an account, like on the web.
class AssistantScreen extends ConsumerWidget {
  const AssistantScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final auth = ref.watch(authControllerProvider);
    if (auth is! SignedIn) {
      return ListPageScaffold(
        title: l10n.tabAssistant,
        body: SignInPrompt(
          icon: Icons.auto_awesome_outlined,
          title: l10n.assistantSignInTitle,
          message: l10n.assistantSignIn,
        ),
      );
    }
    final session = ref.watch(assistantProvider.select((s) => s.session));
    final title = session?.title.isNotEmpty ?? false
        ? session!.title
        : l10n.tabAssistant;

    return ListPageScaffold(
      title: title,
      drawer: const ChatSessionsDrawer(),
      leading: Builder(
        builder: (context) => CircleIconButton(
          key: const Key('assistant.history'),
          icon: Icons.menu_rounded,
          tooltip: l10n.chatHistory,
          onPressed: () => Scaffold.of(context).openDrawer(),
        ),
      ),
      actions: [
        CircleIconButton(
          key: const Key('assistant.new'),
          icon: Icons.add_comment_outlined,
          tooltip: l10n.newChat,
          onPressed: ref.read(assistantProvider.notifier).newChat,
        ),
      ],
      body: AssistantConversation(
        welcome: (onPick) =>
            AssistantWelcome(name: auth.user.name, onPick: onPick),
      ),
    );
  }
}
