import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/conversation.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'party_avatar.dart';

// The room's title: who, and what is going on between you (the service in
// progress, "not started yet", or nothing running).
class ConversationTitle extends StatelessWidget {
  const ConversationTitle({super.key, required this.room});

  final ChatRoom room;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final consultation = room.activeConsultation;
    final subtitle = consultation == null
        ? l10n.chatNoActiveConsultation
        : consultation.hasStarted
        ? consultation.serviceName
        : l10n.chatNotStartedYet(consultation.serviceName);
    return Row(
      children: [
        PartyAvatar(party: room.otherParty, size: 40),
        const SizedBox(width: Space.sm),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                partyName(l10n, room.otherParty),
                key: const Key('chat.partyName'),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.titleMedium,
              ),
              Text(
                subtitle,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.labelSmall?.copyWith(
                  color: p.textSecondary,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
