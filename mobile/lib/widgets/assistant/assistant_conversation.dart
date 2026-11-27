import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../state/assistant_state.dart';
import '../../state/composer_state.dart';
import '../../state/thinking_level_state.dart';
import '../layout/tab_reselect.dart';
import '../ui/state_views.dart';
import 'chat_composer.dart';
import 'chat_message_view.dart';

// The open conversation of the AI assistant and its composer — the
// client's tab (AssistantScreen) and the lawyer's page
// (LawyerAssistantScreen) only differ around it. `welcome` fills a new
// conversation; picking one of its questions sends it.
class AssistantConversation extends ConsumerStatefulWidget {
  const AssistantConversation({super.key, required this.welcome});

  final Widget Function(ValueChanged<String> onPick) welcome;

  @override
  ConsumerState<AssistantConversation> createState() =>
      _AssistantConversationState();
}

class _AssistantConversationState extends ConsumerState<AssistantConversation> {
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
    if (_scroll.hasClients) _scroll.jumpTo(0);
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(assistantProvider);
    final controller = ref.read(assistantProvider.notifier);
    final messages = state.messages.reversed.toList();

    final Widget body;
    if (state.messagesLoading) {
      body = const LoadingView();
    } else if (state.error != null) {
      body = ErrorState(
        error: state.error,
        onRetry: () => controller.openSession(state.session!),
      );
    } else if (messages.isEmpty) {
      body = widget.welcome(_send);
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

    // As the client's AI tab: back to the newest message (the reversed
    // list's start) and fetch again.
    return TabReselectListener(
      controller: _scroll,
      onReload: controller.reload,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(child: body),
          ChatComposer(
            controller: _input,
            sending: state.sending,
            onSend: _send,
            onStop: controller.stop,
          ),
        ],
      ),
    );
  }
}
