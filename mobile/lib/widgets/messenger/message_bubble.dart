import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/conversation.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/dialogs.dart';
import 'linkified_text.dart';
import 'message_attachment_view.dart';
import 'voice_clip_view.dart';

// Mirrors RECALL_WINDOW_HOURS on the backend.
const recallWindow = Duration(hours: 24);

// What can be done with a message, wired by the thread.
class MessageActions {
  const MessageActions({
    required this.onReply,
    required this.onReact,
    required this.onRecall,
    required this.onJumpTo,
  });

  // Null while the room is closed: the thread is then read-only, so no
  // replying, reacting or unsending — only copying.
  final VoidCallback? onReply;
  final ValueChanged<String?>? onReact;
  final VoidCallback? onRecall;

  bool get canAct => onReact != null;
  final ValueChanged<String> onJumpTo;
}

// One message: ours on the right in red, theirs on the left in grey; the
// quote it answers above, the files and the caption, its reactions, and
// the time (with "Đã xem" under my newest one). Long-press for reactions
// and the menu; swipe right to reply. A system line sits in the middle.
class MessageBubble extends StatelessWidget {
  const MessageBubble({
    super.key,
    required this.message,
    this.partyName = '',
    this.status,
    this.highlighted = false,
    this.actions,
  });

  final ConversationMessage message;
  final String partyName;
  // Under my newest message only: true seen, false sent.
  final bool? status;
  final bool highlighted;
  final MessageActions? actions;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final time = DateFormat('HH:mm').format(message.createdAt.toLocal());
    if (message.type == MessageType.system) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: Space.xs),
        child: Text(
          message.content,
          textAlign: TextAlign.center,
          style: theme.textTheme.labelSmall?.copyWith(color: p.textSecondary),
        ),
      );
    }
    final mine = message.mine;
    final recalled = message.recalled;
    final caption = recalled ? '' : message.caption;
    final quote = message.replyTo;
    final body = Column(
      crossAxisAlignment: mine
          ? CrossAxisAlignment.end
          : CrossAxisAlignment.start,
      children: [
        if (quote != null)
          GestureDetector(
            key: Key('message.quote.${message.id}'),
            onTap: () => actions?.onJumpTo(quote.messageId),
            child: Container(
              margin: const EdgeInsets.only(bottom: 2),
              padding: const EdgeInsets.symmetric(
                horizontal: Space.sm,
                vertical: Space.xxs,
              ),
              decoration: BoxDecoration(
                color: p.surfaceMuted.withValues(alpha: 0.7),
                borderRadius: BorderRadius.circular(Radii.md),
                border: Border(
                  left: BorderSide(color: p.textSecondary, width: 3),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    quote.mine ? l10n.chatQuoteYou : partyName,
                    style: theme.textTheme.labelSmall?.copyWith(
                      color: p.textSecondary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  Text(
                    quote.recalled
                        ? l10n.chatRecalled
                        : quote.excerpt.isNotEmpty
                        ? quote.excerpt
                        : quote.type == MessageType.voice
                        ? l10n.chatQuoteVoice
                        : l10n.chatQuoteAttachment,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: p.textSecondary,
                      fontStyle: quote.recalled ? FontStyle.italic : null,
                    ),
                  ),
                ],
              ),
            ),
          ),
        if (recalled)
          Container(
            key: Key('message.recalled.${message.id}'),
            padding: const EdgeInsets.symmetric(
              horizontal: Space.sm + 2,
              vertical: Space.xs,
            ),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(Radii.lg),
              border: Border.all(color: p.border),
            ),
            child: Text(
              l10n.chatRecalled,
              style: theme.textTheme.bodyMedium?.copyWith(
                color: p.textSecondary,
                fontStyle: FontStyle.italic,
              ),
            ),
          ),
        if (!recalled)
          for (final file in message.attachments)
            Padding(
              padding: const EdgeInsets.only(bottom: Space.xxs),
              child: file.isAudio
                  ? VoiceClipView(file: file, mine: mine)
                  : MessageAttachmentView(file: file),
            ),
        if (caption.isNotEmpty)
          Container(
            key: Key('message.${message.id}'),
            padding: const EdgeInsets.symmetric(
              horizontal: Space.sm + 2,
              vertical: Space.xs,
            ),
            decoration: BoxDecoration(
              color: mine ? p.brand : p.surfaceMuted,
              borderRadius: BorderRadius.only(
                topLeft: const Radius.circular(Radii.lg),
                topRight: const Radius.circular(Radii.lg),
                bottomLeft: Radius.circular(mine ? Radii.lg : Radii.xs),
                bottomRight: Radius.circular(mine ? Radii.xs : Radii.lg),
              ),
            ),
            child: LinkifiedText(
              caption,
              style: theme.textTheme.bodyLarge?.copyWith(
                color: mine ? p.onBrand : p.textPrimary,
              ),
              linkColor: mine ? p.onBrand : p.brand,
            ),
          ),
        if (!recalled && message.reactions.isNotEmpty)
          _Reactions(
            message: message,
            onToggle: (emoji, isMine) =>
                actions?.onReact?.call(isMine ? null : emoji),
          ),
        Padding(
          padding: const EdgeInsets.only(top: 2, left: 4, right: 4),
          child: Text(
            status == null
                ? time
                : '$time · ${status! ? l10n.chatSeen : l10n.chatSent}',
            key: status == null ? null : const Key('message.readStatus'),
            style: theme.textTheme.labelSmall?.copyWith(color: p.textSecondary),
          ),
        ),
      ],
    );
    return Align(
      alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: MediaQuery.sizeOf(context).width * 0.8,
        ),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 250),
          decoration: BoxDecoration(
            color: highlighted ? p.brand.withValues(alpha: 0.12) : null,
            borderRadius: BorderRadius.circular(Radii.lg),
          ),
          child: actions == null || recalled
              ? body
              : _SwipeToReply(
                  key: Key('message.swipe.${message.id}'),
                  onReply: actions!.onReply,
                  child: actions!.canAct || message.caption.isNotEmpty
                      ? _HoldToSelect(
                          key: Key('message.hold.${message.id}'),
                          onSelected: () => _showMenu(context),
                          child: body,
                        )
                      : body,
                ),
        ),
      ),
    );
  }

  Future<void> _showMenu(BuildContext context) async {
    final l10n = AppLocalizations.of(context);
    final actions = this.actions!;
    final caption = message.caption;
    final recallable =
        actions.onRecall != null &&
        message.mine &&
        DateTime.now().difference(message.createdAt) < recallWindow;
    final mine = message.myReaction?.emoji;
    final preview = caption.isNotEmpty
        ? caption
        : message.type == MessageType.voice
        ? l10n.chatQuoteVoice
        : l10n.chatQuoteAttachment;
    final choice = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      // Lighter than the default, so the held message stays clearly lit
      // behind the sheet.
      barrierColor: Colors.black.withValues(alpha: 0.25),
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Which message this menu is for, in a line.
            Padding(
              padding: const EdgeInsets.fromLTRB(
                Space.page,
                0,
                Space.page,
                Space.xs,
              ),
              child: Text(
                preview,
                key: const Key('message.menu.preview'),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodyMedium
                    ?.copyWith(color: context.palette.textSecondary),
              ),
            ),
            if (actions.canAct) ...[
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Space.page),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceAround,
                  children: [
                    for (final emoji in messageReactions)
                      InkWell(
                        key: Key('message.react.$emoji'),
                        customBorder: const CircleBorder(),
                        onTap: () => Navigator.pop(context, 'react:$emoji'),
                        child: Container(
                          padding: const EdgeInsets.all(Space.xs),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: emoji == mine
                                ? context.palette.brand.withValues(alpha: 0.15)
                                : null,
                          ),
                          child: Text(
                            emoji,
                            style: const TextStyle(fontSize: 28),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              const Divider(),
            ],
            if (actions.onReply != null)
              ListTile(
                key: const Key('message.menu.reply'),
                leading: const Icon(Icons.reply_rounded),
                title: Text(l10n.chatReply),
                onTap: () => Navigator.pop(context, 'reply'),
              ),
            if (caption.isNotEmpty)
              ListTile(
                key: const Key('message.menu.copy'),
                leading: const Icon(Icons.copy_rounded),
                title: Text(l10n.chatCopy),
                onTap: () => Navigator.pop(context, 'copy'),
              ),
            if (recallable)
              ListTile(
                key: const Key('message.menu.recall'),
                leading: const Icon(Icons.undo_rounded),
                title: Text(l10n.chatRecall),
                onTap: () => Navigator.pop(context, 'recall'),
              ),
          ],
        ),
      ),
    );
    if (choice == null || !context.mounted) return;
    if (choice.startsWith('react:')) {
      final emoji = choice.substring(6);
      actions.onReact?.call(emoji == mine ? null : emoji);
    } else if (choice == 'reply') {
      actions.onReply?.call();
    } else if (choice == 'copy') {
      await Clipboard.setData(ClipboardData(text: caption));
      if (context.mounted) showToast(context, l10n.chatCopied);
    } else if (choice == 'recall') {
      final confirmed = await showConfirmDialog(
        context,
        title: l10n.chatRecall,
        message: l10n.chatRecallConfirm,
        confirmLabel: l10n.chatRecall,
        cancelLabel: l10n.cancel,
        destructive: true,
      );
      if (confirmed) actions.onRecall?.call();
    }
  }
}

// One chip per emoji under the bubble; tapping my own takes it off.
class _Reactions extends StatelessWidget {
  const _Reactions({required this.message, required this.onToggle});

  final ConversationMessage message;
  final void Function(String emoji, bool mine) onToggle;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final groups = <String, ({int count, bool mine})>{};
    for (final reaction in message.reactions) {
      final group = groups[reaction.emoji] ?? (count: 0, mine: false);
      groups[reaction.emoji] = (
        count: group.count + 1,
        mine: group.mine || reaction.mine,
      );
    }
    return Padding(
      padding: const EdgeInsets.only(top: 2),
      child: Wrap(
        spacing: 4,
        children: [
          for (final MapEntry(key: emoji, value: group) in groups.entries)
            GestureDetector(
              key: Key('message.reaction.${message.id}.$emoji'),
              onTap: () => onToggle(emoji, group.mine),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                decoration: BoxDecoration(
                  color: p.surface,
                  borderRadius: BorderRadius.circular(Radii.pill),
                  border: Border.all(color: group.mine ? p.brand : p.border),
                ),
                child: Text(
                  group.count > 1 ? '$emoji ${group.count}' : emoji,
                  style: const TextStyle(fontSize: 14),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

// Drag a message to the right to answer it, the way chat apps do.
// Long-press on a message, as on Messenger: it sinks a little under the
// finger, then — with a tap of the haptics — pops up lit while its menu is
// open, so it is clear which message the reaction or reply is for.
class _HoldToSelect extends StatefulWidget {
  const _HoldToSelect({
    super.key,
    required this.onSelected,
    required this.child,
  });

  // Opens the menu; the message stays lit until it closes.
  final Future<void> Function() onSelected;
  final Widget child;

  @override
  State<_HoldToSelect> createState() => _HoldToSelectState();
}

class _HoldToSelectState extends State<_HoldToSelect> {
  bool _pressing = false;
  bool _selected = false;

  Future<void> _select() async {
    HapticFeedback.mediumImpact();
    setState(() {
      _pressing = false;
      _selected = true;
    });
    try {
      await widget.onSelected();
    } finally {
      if (mounted) setState(() => _selected = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return GestureDetector(
      onLongPressDown: (_) => setState(() => _pressing = true),
      onLongPressCancel: () => setState(() => _pressing = false),
      onLongPress: _select,
      child: AnimatedScale(
        key: const Key('message.holdScale'),
        scale: _selected
            ? 1.04
            : _pressing
            ? 0.97
            : 1,
        duration: Duration(milliseconds: _selected ? 160 : 220),
        curve: _selected ? Curves.easeOutBack : Curves.easeOut,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 160),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(Radii.lg),
            color: _selected ? p.textPrimary.withValues(alpha: 0.08) : null,
            boxShadow: _selected
                ? [
                    BoxShadow(
                      color: p.brand.withValues(alpha: 0.35),
                      blurRadius: 18,
                      spreadRadius: 1,
                    ),
                  ]
                : null,
          ),
          child: widget.child,
        ),
      ),
    );
  }
}

class _SwipeToReply extends StatefulWidget {
  const _SwipeToReply({super.key, required this.onReply, required this.child});

  final VoidCallback? onReply;
  final Widget child;

  @override
  State<_SwipeToReply> createState() => _SwipeToReplyState();
}

class _SwipeToReplyState extends State<_SwipeToReply> {
  static const _trigger = 56.0;
  double _dx = 0;

  @override
  Widget build(BuildContext context) {
    if (widget.onReply == null) return widget.child;
    return GestureDetector(
      onHorizontalDragUpdate: (details) => setState(
        () => _dx = (_dx + details.delta.dx).clamp(0.0, _trigger * 1.3),
      ),
      onHorizontalDragEnd: (_) {
        if (_dx >= _trigger) {
          HapticFeedback.selectionClick();
          widget.onReply!();
        }
        setState(() => _dx = 0);
      },
      onHorizontalDragCancel: () => setState(() => _dx = 0),
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          if (_dx > 8)
            Positioned(
              left: -28,
              top: 0,
              bottom: 0,
              child: Opacity(
                opacity: (_dx / _trigger).clamp(0.0, 1.0),
                child: const Icon(Icons.reply_rounded, size: 20),
              ),
            ),
          Transform.translate(offset: Offset(_dx, 0), child: widget.child),
        ],
      ),
    );
  }
}
