import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/assistant_state.dart';
import '../../state/auth_state.dart';
import '../../state/composer_state.dart';
import '../../state/thinking_level_state.dart';
import '../../widgets/assistant/assistant_welcome.dart';
import '../../widgets/assistant/chat_composer.dart';
import '../../widgets/assistant/chat_message_view.dart';
import '../../widgets/assistant/chat_sessions_drawer.dart';
import '../../widgets/auth/sign_in_prompt.dart';
import '../../widgets/layout/list_page_scaffold.dart';
import '../../widgets/ui/circle_icon_button.dart';
import '../../widgets/ui/state_views.dart';

// The AI legal assistant (the web's /assistant): conversations in a
// drawer, the answer streaming in with its sources, lawyer suggestions
// under it. Needs an account, like on the web.
class AssistantScreen extends ConsumerStatefulWidget {
  const AssistantScreen({super.key});

  @override
  ConsumerState<AssistantScreen> createState() => _AssistantScreenState();
}

class _AssistantScreenState extends ConsumerState<AssistantScreen> {
  final _input = TextEditingController();
  final _scroll = ScrollController();

  @override
  void initState() {
    super.initState();
    // The list is reversed: its end is the oldest message.
    _scroll.addListener(() {
      if (_scroll.position.extentAfter < 200) {
        ref.read(assistantProvider.notifier).loadOlder();
      }
    });
  }

  @override
  void dispose() {
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  // The question with the attachments uploaded so far and the chosen
  // thinking level; a suggested question goes without the composer's files.
  void _send([String? suggested]) {
    final content = suggested ?? _input.text;
    if (content.trim().isEmpty) return;
    final composer = ref.read(composerProvider.notifier);
    ref
        .read(assistantProvider.notifier)
        .send(
          content,
          thinkingLevelId: ref.read(thinkingLevelProvider).selectedId,
          attachments: suggested == null ? composer.ready : const [],
        );
    if (suggested == null) {
      composer.clear();
      _input.clear();
    }
    // The answer needs the room the keyboard takes.
    FocusManager.instance.primaryFocus?.unfocus();
    if (_scroll.hasClients) _scroll.jumpTo(0);
  }

  @override
  Widget build(BuildContext context) {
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
    final state = ref.watch(assistantProvider);
    final controller = ref.read(assistantProvider.notifier);
    final messages = state.messages.reversed.toList();
    final title = state.session?.title.isNotEmpty ?? false
        ? state.session!.title
        : l10n.tabAssistant;

    final Widget body;
    if (state.messagesLoading) {
      body = const LoadingView();
    } else if (state.error != null) {
      body = ErrorState(
        error: state.error,
        onRetry: () => controller.openSession(state.session!),
      );
    } else if (messages.isEmpty) {
      body = AssistantWelcome(name: auth.user.name, onPick: _send);
    } else {
      body = ListView.builder(
        key: const Key('assistant.messages'),
        controller: _scroll,
        reverse: true,
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
        itemCount: messages.length + (state.loadingOlder ? 1 : 0),
        itemBuilder: (context, index) => index < messages.length
            ? ChatMessageView(message: messages[index], isLast: index == 0)
            : const LoadingView(compact: true),
      );
    }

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
          onPressed: controller.newChat,
        ),
      ],
      body: body,
      bottom: ChatComposer(
        controller: _input,
        sending: state.sending,
        onSend: _send,
        onStop: controller.stop,
      ),
    );
  }
}
