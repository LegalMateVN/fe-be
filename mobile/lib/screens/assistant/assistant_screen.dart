import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../services/chat_service.dart';
import '../../state/assistant_extras.dart';
import '../../state/assistant_state.dart';
import '../../state/auth_state.dart';
import '../../widgets/async_states.dart';
import '../../widgets/sign_in_prompt.dart';
import 'chat_message_view.dart';
import 'chat_sessions_drawer.dart';

// The AI legal assistant (the web's /assistant): conversations in a
// drawer, the answer streaming in with its sources, lawyer suggestions
// under it. Needs an account, like on the web.
class AssistantScreen extends ConsumerWidget {
  const AssistantScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final signedIn = ref.watch(authControllerProvider) is SignedIn;
    if (!signedIn) {
      return Scaffold(
        appBar: AppBar(title: Text(l10n.tabAssistant)),
        body: SignInPrompt(message: l10n.assistantSignIn),
      );
    }
    return const _Assistant();
  }
}

class _Assistant extends ConsumerStatefulWidget {
  const _Assistant();

  @override
  ConsumerState<_Assistant> createState() => _AssistantState();
}

class _AssistantState extends ConsumerState<_Assistant> {
  final _input = TextEditingController();
  final _scroll = ScrollController();

  @override
  void initState() {
    super.initState();
    _input.addListener(() => setState(() {}));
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

  void _send([String? text]) {
    final content = text ?? _input.text;
    if (content.trim().isEmpty) return;
    ref.read(assistantProvider.notifier).send(content);
    _input.clear();
    if (_scroll.hasClients) _scroll.jumpTo(0);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final state = ref.watch(assistantProvider);
    final controller = ref.read(assistantProvider.notifier);
    final messages = state.messages.reversed.toList();

    return Scaffold(
      appBar: AppBar(
        title: Text(
          state.session?.title.isNotEmpty ?? false
              ? state.session!.title
              : l10n.tabAssistant,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        actions: [
          IconButton(
            key: const Key('assistant.new'),
            tooltip: l10n.newChat,
            onPressed: controller.newChat,
            icon: const Icon(Icons.add_comment_outlined),
          ),
        ],
      ),
      drawer: const ChatSessionsDrawer(),
      body: Column(
        children: [
          Expanded(
            child: state.messagesLoading
                ? const Center(child: CircularProgressIndicator())
                : state.error != null
                ? LoadError(
                    error: state.error,
                    onRetry: () => controller.openSession(state.session!),
                  )
                : messages.isEmpty
                ? _Welcome(onPick: _send)
                : ListView.builder(
                    key: const Key('assistant.messages'),
                    controller: _scroll,
                    reverse: true,
                    padding: const EdgeInsets.fromLTRB(12, 12, 12, 12),
                    itemCount: messages.length + (state.loadingOlder ? 1 : 0),
                    itemBuilder: (context, index) => index < messages.length
                        ? ChatMessageView(message: messages[index])
                        : const Padding(
                            padding: EdgeInsets.all(12),
                            child: Center(child: CircularProgressIndicator()),
                          ),
                  ),
          ),
          _Composer(
            controller: _input,
            sending: state.sending,
            onSend: _send,
            onStop: controller.stop,
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
            child: Text(
              l10n.aiDisclaimer,
              textAlign: TextAlign.center,
              style: theme.textTheme.labelSmall?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Welcome extends ConsumerWidget {
  const _Welcome({required this.onPick});

  final ValueChanged<String> onPick;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final user = ref.watch(authControllerProvider);
    final topics = ref.watch(legalTopicsProvider).value ?? const [];
    final name = user is SignedIn ? user.user.name : '';
    return ListView(
      padding: const EdgeInsets.all(24),
      children: [
        const SizedBox(height: 24),
        Icon(Icons.auto_awesome, size: 40, color: theme.colorScheme.primary),
        const SizedBox(height: 12),
        Text(
          l10n.assistantGreeting(name),
          textAlign: TextAlign.center,
          style: theme.textTheme.titleLarge?.copyWith(
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          l10n.assistantWelcome,
          textAlign: TextAlign.center,
          style: TextStyle(color: theme.colorScheme.onSurfaceVariant),
        ),
        if (topics.isNotEmpty) ...[
          const SizedBox(height: 24),
          Text(l10n.tryAsking, style: theme.textTheme.labelLarge),
          const SizedBox(height: 8),
          for (final topic in topics)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: OutlinedButton(
                style: OutlinedButton.styleFrom(
                  alignment: Alignment.centerLeft,
                  padding: const EdgeInsets.all(12),
                ),
                onPressed: () => onPick(l10n.topicQuestion(topic)),
                child: Text(l10n.topicQuestion(topic)),
              ),
            ),
        ],
      ],
    );
  }
}

class _Composer extends StatelessWidget {
  const _Composer({
    required this.controller,
    required this.sending,
    required this.onSend,
    required this.onStop,
  });

  final TextEditingController controller;
  final bool sending;
  final VoidCallback onSend;
  final VoidCallback onStop;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return SafeArea(
      top: false,
      bottom: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 6, 12, 6),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Expanded(
              child: TextField(
                key: const Key('assistant.input'),
                controller: controller,
                minLines: 1,
                maxLines: 5,
                textInputAction: TextInputAction.newline,
                decoration: InputDecoration(
                  hintText: l10n.assistantPlaceholder,
                  isDense: true,
                ),
              ),
            ),
            const SizedBox(width: 8),
            sending
                ? IconButton.filledTonal(
                    key: const Key('assistant.stop'),
                    tooltip: l10n.stopAnswer,
                    onPressed: onStop,
                    icon: const Icon(Icons.stop),
                  )
                : IconButton.filled(
                    key: const Key('assistant.send'),
                    tooltip: l10n.send,
                    onPressed: controller.text.trim().isEmpty ? null : onSend,
                    icon: const Icon(Icons.arrow_upward),
                  ),
          ],
        ),
      ),
    );
  }
}

extension on AppLocalizations {
  String topicQuestion(LegalTopic topic) {
    final title = topic.articleTitle;
    if (topic.isOffence) return suggestionCrimeQuestion(title);
    // Mid-sentence in Vietnamese, so the title loses its capital.
    final midSentence = localeName == 'vi' && title.isNotEmpty
        ? title[0].toLowerCase() + title.substring(1)
        : title;
    return suggestionQuestion(midSentence);
  }
}
