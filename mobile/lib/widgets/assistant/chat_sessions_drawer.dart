import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/chat.dart';
import '../../services/core/api_exception.dart';
import '../../state/assistant_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';
import '../ui/dialogs.dart';
import '../ui/state_views.dart';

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
    final confirmed = await showConfirmDialog(
      context,
      title: l10n.deleteChatTitle,
      message: l10n.deleteChatBody(session.title),
      confirmLabel: l10n.delete,
      cancelLabel: l10n.cancel,
      destructive: true,
    );
    if (!confirmed || !context.mounted) return;
    try {
      await ref.read(assistantProvider.notifier).deleteSession(session);
    } on ApiException catch (error) {
      if (context.mounted) showToast(context, errorMessage(l10n, error));
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final state = ref.watch(assistantProvider);
    final controller = ref.read(assistantProvider.notifier);
    final pinned = state.sessions.where((s) => s.isPinned).toList();
    final recent = state.sessions.where((s) => !s.isPinned).toList();

    Widget header(String text) => Padding(
      padding: const EdgeInsets.fromLTRB(Space.page, Space.md, Space.page, 4),
      child: Text(text, style: theme.textTheme.labelSmall),
    );

    Widget tile(ChatSession session) {
      final selected = state.session?.id == session.id;
      return Padding(
        padding: const EdgeInsets.symmetric(horizontal: Space.xs),
        child: ListTile(
          key: Key('session.${session.id}'),
          selected: selected,
          selectedTileColor: p.brandSoft,
          selectedColor: p.brand,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(Radii.md),
          ),
          leading: Icon(
            session.isPinned
                ? Icons.push_pin_outlined
                : Icons.chat_bubble_outline_rounded,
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
        ),
      );
    }

    return Drawer(
      backgroundColor: p.background,
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(
                Space.page,
                Space.md,
                Space.page,
                Space.xs,
              ),
              child: Text(
                l10n.chatHistory,
                style: theme.textTheme.headlineSmall,
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(Space.page),
              child: AppButton(
                label: l10n.newChat,
                icon: Icons.add_rounded,
                onPressed: () {
                  Navigator.pop(context);
                  controller.newChat();
                },
              ),
            ),
            Expanded(
              child: state.sessionsLoading && state.sessions.isEmpty
                  ? const LoadingView()
                  : state.sessions.isEmpty
                  ? EmptyState(
                      compact: true,
                      icon: Icons.forum_outlined,
                      title: l10n.noChats,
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
              padding: const EdgeInsets.all(Space.page),
              child: Text(
                l10n.deleteChatHint,
                style: theme.textTheme.labelSmall,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
