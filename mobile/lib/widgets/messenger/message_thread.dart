import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/messaging_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'message_bubble.dart';

// The messages of a room, newest at the bottom. The list is reversed, so it
// opens on the newest message and stays there as new ones come in (and as
// pictures load); reaching the top fetches the page above.
class MessageThread extends ConsumerWidget {
  const MessageThread({super.key, required this.slug});

  final String slug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final state = ref.watch(conversationProvider(slug));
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
    final hasOlder = state.olderCursor != null;
    return NotificationListener<ScrollNotification>(
      onNotification: (notification) {
        final metrics = notification.metrics;
        if (hasOlder && metrics.pixels >= metrics.maxScrollExtent - 200) {
          ref.read(conversationProvider(slug).notifier).loadOlder();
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
          final message = messages[messages.length - 1 - i];
          return MessageBubble(key: ValueKey(message.id), message: message);
        },
      ),
    );
  }
}
