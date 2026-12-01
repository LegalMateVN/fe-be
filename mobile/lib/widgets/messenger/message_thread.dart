import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/conversation.dart';
import '../../state/messaging_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'call_message_tile.dart';
import 'message_bubble.dart';

// The messages of a room, newest at the bottom, a line between days. The
// list is reversed, so it opens on the newest message and stays there as
// new ones come in (and as pictures load); reaching the top fetches the
// page above. A quote scrolls back to what it answers.
class MessageThread extends ConsumerStatefulWidget {
  const MessageThread({super.key, required this.slug});

  final String slug;

  @override
  ConsumerState<MessageThread> createState() => _MessageThreadState();
}

class _MessageThreadState extends ConsumerState<MessageThread> {
  // One key per message on screen, so a quote can find its original.
  final _keys = <String, GlobalKey>{};
  String? _highlighted;

  ConversationController get _room =>
      ref.read(conversationProvider(widget.slug).notifier);

  Future<void> _jumpTo(String id) async {
    final target = _keys[id]?.currentContext;
    if (target == null) return;
    await Scrollable.ensureVisible(
      target,
      alignment: 0.5,
      duration: const Duration(milliseconds: 250),
    );
    if (!mounted) return;
    setState(() => _highlighted = id);
    await Future<void>.delayed(const Duration(milliseconds: 1500));
    if (mounted && _highlighted == id) setState(() => _highlighted = null);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final state = ref.watch(conversationProvider(widget.slug));
    final messages = state.messages;
    if (messages.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(Space.xl),
          child: Text(
            l10n.chatEmpty,
            key: const Key('chat.empty'),
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodyMedium
                ?.copyWith(color: p.textSecondary),
          ),
        ),
      );
    }
    final room = state.room;
    final party = room?.otherParty;
    final partyName = party == null
        ? ''
        : party.isDeleted
        ? l10n.chatDeletedAccount
        : party.name ?? '';
    final canReply = room?.canSend ?? false;
    // "Đã xem" sits under my newest message only. A call is a record, not
    // something said, so it never carries it.
    bool said(ConversationMessage message) =>
        message.mine && !message.recalled && message.type != MessageType.call;
    final lastMine = messages.lastWhere(said, orElse: () => messages.first);
    final lastMineId = said(lastMine) ? lastMine.id : null;
    final hasOlder = state.olderCursor != null;
    _keys.removeWhere((id, _) => !messages.any((message) => message.id == id));
    return NotificationListener<ScrollNotification>(
      onNotification: (notification) {
        final metrics = notification.metrics;
        if (hasOlder && metrics.pixels >= metrics.maxScrollExtent - 200) {
          _room.loadOlder();
        }
        return false;
      },
      child: ListView.separated(
        key: const Key('chat.thread'),
        reverse: true,
        padding: const EdgeInsets.fromLTRB(
          Space.page,
          Space.sm,
          Space.page,
          Space.sm,
        ),
        itemCount: messages.length + (hasOlder ? 1 : 0),
        separatorBuilder: (_, _) => const SizedBox(height: Space.xs),
        itemBuilder: (context, i) {
          if (i == messages.length) {
            return const Padding(
              key: Key('chat.loadingOlder'),
              padding: EdgeInsets.all(Space.sm),
              child: Center(
                child: SizedBox.square(
                  dimension: 20,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
              ),
            );
          }
          final index = messages.length - 1 - i;
          final message = messages[index];
          final previous = index > 0 ? messages[index - 1] : null;
          final bubble = message.type == MessageType.call
              ? CallMessageTile(
                  key: _keys.putIfAbsent(message.id, GlobalKey.new),
                  message: message,
                )
              : MessageBubble(
                  key: _keys.putIfAbsent(message.id, GlobalKey.new),
                  message: message,
                  partyName: partyName,
                  highlighted: _highlighted == message.id,
                  status: message.id == lastMineId
                      ? message.readAt != null
                      : null,
                  actions: MessageActions(
                    onReply: canReply ? () => _room.startReply(message) : null,
                    // A closed room is read-only: no reacting or unsending.
                    onReact: canReply
                        ? (emoji) => _room.react(message, emoji)
                        : null,
                    onRecall: canReply ? () => _room.recall(message) : null,
                    onJumpTo: _jumpTo,
                  ),
                );

          if (previous != null && _sameDay(previous, message)) return bubble;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _DateLine(date: message.createdAt.toLocal()),
              const SizedBox(height: Space.xs),
              bubble,
            ],
          );
        },
      ),
    );
  }

  static bool _sameDay(ConversationMessage a, ConversationMessage b) {
    final x = a.createdAt.toLocal();
    final y = b.createdAt.toLocal();
    return x.year == y.year && x.month == y.month && x.day == y.day;
  }
}

class _DateLine extends StatelessWidget {
  const _DateLine({required this.date});

  final DateTime date;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final day = DateTime(date.year, date.month, date.day);
    final label = day == today
        ? l10n.chatToday
        : day == today.subtract(const Duration(days: 1))
        ? l10n.chatYesterday
        : DateFormat(
            date.year == now.year ? 'EEE, d/M' : 'd/M/y',
            l10n.localeName,
          ).format(date);
    return Row(
      key: const Key('chat.dateLine'),
      children: [
        Expanded(child: Divider(color: p.border)),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: Space.sm),
          child: Text(
            label,
            style: Theme.of(context).textTheme.labelSmall
                ?.copyWith(color: p.textSecondary),
          ),
        ),
        Expanded(child: Divider(color: p.border)),
      ],
    );
  }
}
