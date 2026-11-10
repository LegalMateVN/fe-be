import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/chat.dart';
import '../../services/api_exception.dart';
import '../../state/assistant_state.dart';

// The conversation list, as the web's chat sidebar: pinned first, then the
// latest. Long press deletes.
class ChatSessionsDrawer extends ConsumerWidget {
  const ChatSessionsDrawer({super.key});

  Future<void> _delete(
    BuildContext context,
    WidgetRef ref,
    ChatSession session,
  ) async {
    final l10n = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(l10n.deleteChatTitle),
        content: Text(l10n.deleteChatBody(session.title)),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(l10n.cancel),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(l10n.delete),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await ref.read(assistantProvider.notifier).deleteSession(session);
    } on ApiException catch (error) {
      messenger.showSnackBar(
        SnackBar(content: Text(error.message ?? l10n.connectionError)),
      );
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final state = ref.watch(assistantProvider);
    final controller = ref.read(assistantProvider.notifier);
    final pinned = state.sessions.where((s) => s.isPinned).toList();
    final recent = state.sessions.where((s) => !s.isPinned).toList();

    Widget header(String text) => Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
      child: Text(
        text,
        style: theme.textTheme.labelMedium?.copyWith(
          color: theme.colorScheme.onSurfaceVariant,
        ),
      ),
    );

    Widget tile(ChatSession session) => ListTile(
      key: Key('session.${session.id}'),
      selected: state.session?.id == session.id,
      leading: Icon(
        session.isPinned ? Icons.push_pin_outlined : Icons.chat_bubble_outline,
        size: 20,
      ),
      title: Text(
        session.title.isEmpty ? l10n.untitledChat : session.title,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      ),
      onTap: () {
        Navigator.pop(context);
        controller.openSession(session);
      },
      onLongPress: () => _delete(context, ref, session),
    );

    return Drawer(
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.all(12),
              child: FilledButton.icon(
                onPressed: () {
                  Navigator.pop(context);
                  controller.newChat();
                },
                icon: const Icon(Icons.add),
                label: Text(l10n.newChat),
              ),
            ),
            Expanded(
              child: state.sessionsLoading && state.sessions.isEmpty
                  ? const Center(child: CircularProgressIndicator())
                  : state.sessions.isEmpty
                  ? Center(
                      child: Padding(
                        padding: const EdgeInsets.all(24),
                        child: Text(l10n.noChats, textAlign: TextAlign.center),
                      ),
                    )
                  : ListView(
                      children: [
                        if (pinned.isNotEmpty) ...[
                          header(l10n.pinnedChats),
                          ...pinned.map(tile),
                        ],
                        if (recent.isNotEmpty) ...[
                          header(l10n.recentChats),
                          ...recent.map(tile),
                        ],
                      ],
                    ),
            ),
            Padding(
              padding: const EdgeInsets.all(12),
              child: Text(
                l10n.deleteChatHint,
                style: theme.textTheme.labelSmall?.copyWith(
                  color: theme.colorScheme.onSurfaceVariant,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
