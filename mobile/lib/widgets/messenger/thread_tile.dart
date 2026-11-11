import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/conversation.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'party_avatar.dart';

// How long ago, in the few words a chat list has room for.
String shortAgo(AppLocalizations l10n, DateTime at, {DateTime? now}) {
  final minutes = (now ?? DateTime.now()).difference(at).inMinutes;
  if (minutes < 1) return l10n.chatJustNow;
  if (minutes < 60) return l10n.chatMinutesAgo(minutes);
  final hours = (minutes / 60).round();
  if (hours < 24) return l10n.chatHoursAgo(hours);
  return l10n.chatDaysAgo((hours / 24).round());
}

// One row of the inbox: who, the last message ("You: ..." for ours), how
// long ago, and a red dot while something is unread.
class ThreadTile extends StatelessWidget {
  const ThreadTile({super.key, required this.thread, required this.onTap});

  final ChatThread thread;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final last = thread.lastMessage;
    final unread = thread.unreadCount > 0;
    return InkWell(
      key: Key('inbox.thread.${thread.conversationSlug}'),
      onTap: onTap,
      borderRadius: Radii.card,
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: Space.xs,
          vertical: Space.sm,
        ),
        child: Row(
          children: [
            PartyAvatar(party: thread.otherParty, size: 52),
            const SizedBox(width: Space.sm),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          partyName(l10n, thread.otherParty),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.titleMedium?.copyWith(
                            fontWeight: unread
                                ? FontWeight.w700
                                : FontWeight.w600,
                          ),
                        ),
                      ),
                      if (last != null) ...[
                        const SizedBox(width: Space.xs),
                        Text(
                          shortAgo(l10n, last.createdAt),
                          style: theme.textTheme.labelSmall?.copyWith(
                            color: p.textSecondary,
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 2),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          last == null
                              ? l10n.chatNoMessagesYet
                              : last.mine
                              ? l10n.chatYouSaid(last.content)
                              : last.content,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.bodyMedium?.copyWith(
                            color: unread ? p.textPrimary : p.textSecondary,
                            fontWeight: unread ? FontWeight.w600 : null,
                          ),
                        ),
                      ),
                      if (unread) ...[
                        const SizedBox(width: Space.xs),
                        Container(
                          key: Key('inbox.unread.${thread.conversationSlug}'),
                          width: 10,
                          height: 10,
                          decoration: BoxDecoration(
                            color: p.brand,
                            shape: BoxShape.circle,
                          ),
                        ),
                      ],
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
