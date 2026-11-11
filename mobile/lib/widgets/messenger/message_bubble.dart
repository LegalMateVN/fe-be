import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../models/conversation.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'linkified_text.dart';
import 'message_attachment_view.dart';

// One message: ours on the right in red, theirs on the left in grey, the
// files above the caption, the time under it. A system line (the room
// opened, the consultation ended) sits in the middle.
class MessageBubble extends StatelessWidget {
  const MessageBubble({super.key, required this.message});

  final ConversationMessage message;

  @override
  Widget build(BuildContext context) {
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
    final caption = message.caption;
    return Align(
      alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: MediaQuery.sizeOf(context).width * 0.8,
        ),
        child: Column(
          crossAxisAlignment: mine
              ? CrossAxisAlignment.end
              : CrossAxisAlignment.start,
          children: [
            for (final file in message.attachments)
              Padding(
                padding: const EdgeInsets.only(bottom: Space.xxs),
                child: MessageAttachmentView(file: file),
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
            Padding(
              padding: const EdgeInsets.only(top: 2, left: 4, right: 4),
              child: Text(
                time,
                style: theme.textTheme.labelSmall?.copyWith(
                  color: p.textSecondary,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
