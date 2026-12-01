import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/chat.dart';
import '../../services/core/api_exception.dart';
import '../../state/assistant_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../layout/bottom_inset.dart';
import '../ui/app_button.dart';
import '../ui/app_search_bar.dart';
import '../ui/dialogs.dart';
import '../ui/state_views.dart';
import 'session_actions_sheet.dart';

// The conversation list, as the web's chat sidebar: search, pinned first,
// then the latest (more load as it scrolls). Hold and drag to reorder
// within a section; "⋯" to rename, pin or delete.
class ChatSessionsDrawer extends ConsumerStatefulWidget {
  const ChatSessionsDrawer({super.key});

  @override
  ConsumerState<ChatSessionsDrawer> createState() => _ChatSessionsDrawerState();
}

class _ChatSessionsDrawerState extends ConsumerState<ChatSessionsDrawer> {
  final _scroll = ScrollController();
  String _query = '';

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.extentAfter < 300) {
        ref.read(assistantProvider.notifier).loadMoreSessions();
      }
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  AssistantController get _controller => ref.read(assistantProvider.notifier);

  Future<void> _guard(Future<void> Function() action) async {
    final l10n = AppLocalizations.of(context);
    try {
      await action();
    } on ApiException catch (error) {
      if (mounted) showToast(context, errorMessage(l10n, error));
    }
  }

  Future<void> _actions(ChatSession session) async {
    final action = await SessionActionsSheet.show(context, session);
    if (action == null || !mounted) return;
    final l10n = AppLocalizations.of(context);
    switch (action) {
      case SessionAction.rename:
        final title = await showRenameDialog(context, session);
        if (title != null && title.trim().isNotEmpty) {
          await _guard(() => _controller.renameSession(session, title));
        }
      case SessionAction.pin:
        await _guard(() => _controller.togglePin(session));
      case SessionAction.delete:
        final confirmed = await showConfirmDialog(
          context,
          title: l10n.deleteChatTitle,
          message: l10n.deleteChatBody(session.title),
          confirmLabel: l10n.delete,
          cancelLabel: l10n.cancel,
          destructive: true,
        );
        if (confirmed) await _guard(() => _controller.deleteSession(session));
    }
  }

  void _open(ChatSession session) {
    Navigator.pop(context);
    _controller.openSession(session);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final state = ref.watch(assistantProvider);
    // Accent-insensitive, so "luat" finds "luật".
    final query = stripDiacritics(_query.trim().toLowerCase());
    final shown = query.isEmpty
        ? state.sessions
        : [
            for (final s in state.sessions)
              if (stripDiacritics(s.title.toLowerCase()).contains(query)) s,
          ];
    final pinned = shown.where((s) => s.isPinned).toList();
    final recent = shown.where((s) => !s.isPinned).toList();
    final canReorder = query.isEmpty;

    Widget header(String text) => SliverToBoxAdapter(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(Space.page, Space.md, Space.page, 4),
        child: Text(text, style: theme.textTheme.labelSmall),
      ),
    );

    Widget section(List<ChatSession> sessions) => SliverReorderableList(
      itemCount: sessions.length,
      onReorderItem: (oldIndex, newIndex) {
        if (!canReorder) return;
        _guard(() => _controller.moveSession(sessions[oldIndex], newIndex));
      },
      itemBuilder: (context, i) {
        final session = sessions[i];
        final tile = _SessionTile(
          key: ValueKey(session.id),
          session: session,
          selected: state.session?.id == session.id,
          onTap: () => _open(session),
          onMore: () => _actions(session),
        );
        return canReorder
            ? ReorderableDelayedDragStartListener(
                key: ValueKey(session.id),
                index: i,
                child: tile,
              )
            : KeyedSubtree(key: ValueKey(session.id), child: tile);
      },
    );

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
                Space.sm,
              ),
              child: Text(
                l10n.chatHistory,
                style: theme.textTheme.headlineSmall,
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Space.page),
              child: AppButton(
                key: const Key('sessions.new'),
                label: l10n.newChat,
                icon: Icons.add_rounded,
                onPressed: () {
                  Navigator.pop(context);
                  _controller.newChat();
                },
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(
                Space.page,
                Space.sm,
                Space.page,
                0,
              ),
              child: AppSearchBar(
                fieldKey: const Key('sessions.search'),
                hint: l10n.searchChats,
                onChanged: (value) => setState(() => _query = value),
              ),
            ),
            Expanded(
              child: state.sessionsLoading && state.sessions.isEmpty
                  ? const LoadingView()
                  : shown.isEmpty
                  ? EmptyState(
                      compact: true,
                      icon: Icons.forum_outlined,
                      title: query.isEmpty ? l10n.noChats : l10n.noChatResults,
                    )
                  : CustomScrollView(
                      controller: _scroll,
                      slivers: [
                        if (pinned.isNotEmpty) ...[
                          header(l10n.pinnedChats),
                          section(pinned),
                        ],
                        if (recent.isNotEmpty) ...[
                          header(l10n.recentChats),
                          section(recent),
                        ],
                        if (state.loadingMoreSessions)
                          const SliverToBoxAdapter(
                            child: LoadingView(compact: true),
                          ),
                      ],
                    ),
            ),
            Padding(
              // Clear of the floating tab bar, which stays over the drawer.
              padding: EdgeInsets.fromLTRB(
                Space.page,
                Space.page,
                Space.page,
                Space.page + bottomInset(context),
              ),
              child: Text(l10n.sessionsHint, style: theme.textTheme.labelSmall),
            ),
          ],
        ),
      ),
    );
  }
}

class _SessionTile extends StatelessWidget {
  const _SessionTile({
    super.key,
    required this.session,
    required this.selected,
    required this.onTap,
    required this.onMore,
  });

  final ChatSession session;
  final bool selected;
  final VoidCallback onTap;
  final VoidCallback onMore;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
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
              ? Icons.push_pin_rounded
              : Icons.chat_bubble_outline_rounded,
          size: 20,
        ),
        title: Text(
          session.title.isEmpty ? l10n.untitledChat : session.title,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        trailing: IconButton(
          key: Key('session.more.${session.id}'),
          tooltip: l10n.moreOptions,
          onPressed: onMore,
          icon: const Icon(Icons.more_horiz_rounded),
        ),
        onTap: onTap,
      ),
    );
  }
}
