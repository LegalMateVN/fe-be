import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/conversation.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

// "12 phút 30 giây", "45 giây": how long a call lasted.
String callDurationText(AppLocalizations l10n, int seconds) {
  final minutes = seconds ~/ 60;
  final rest = seconds % 60;
  if (minutes == 0) return l10n.callDurationSeconds(rest);
  if (rest == 0) return l10n.callDurationMinutes(minutes);
  return l10n.callDurationMinutesSeconds(minutes, rest);
}

// A call between the messages, the way messaging apps list one
// (phase2-data-model.md §4, "Cuộc gọi trong luồng tin", the web's
// ChatCallLine): on the caller's side, an icon, what happened and how long
// it lasted. Who called decides the words, so the same missed call is
// "Missed call" to one side and "No answer" to the other. It is a record
// of the call: no reply, reaction or unsend.
class CallMessageTile extends StatelessWidget {
  const CallMessageTile({super.key, required this.message});

  final ConversationMessage message;

  @override
  Widget build(BuildContext context) {
    final call = message.call;
    if (call == null) return const SizedBox.shrink();
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final mine = message.mine;
    final (
      String title,
      String? detail,
      IconData icon,
      bool missed,
    ) = switch (call.outcome) {
      CallOutcome.answered => (
        mine ? l10n.chatCallOutgoing : l10n.chatCallIncoming,
        callDurationText(l10n, call.durationSeconds),
        mine ? Icons.call_made_rounded : Icons.call_received_rounded,
        false,
      ),
      CallOutcome.declined => (
        mine ? l10n.chatCallDeclined : l10n.chatCallDeclinedByYou,
        null,
        Icons.call_end_rounded,
        false,
      ),
      // Only the one who missed it is told in red.
      CallOutcome.missed => (
        mine ? l10n.chatCallNoAnswer : l10n.chatCallMissed,
        null,
        mine ? Icons.call_made_rounded : Icons.call_missed_rounded,
        !mine,
      ),
    };
    final time = DateFormat.Hm(l10n.localeName)
        .format(message.createdAt.toLocal());
    final accent = missed ? p.brand : p.textSecondary;
    return Align(
      alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        key: Key('chat.call.${message.id}'),
        padding: const EdgeInsets.fromLTRB(
          Space.sm,
          Space.sm,
          Space.md,
          Space.sm,
        ),
        decoration: BoxDecoration(
          color: p.surface,
          borderRadius: BorderRadius.circular(Radii.lg),
          border: Border.all(color: p.border),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 36,
              height: 36,
              decoration: BoxDecoration(
                color: missed ? p.brandSoft : p.surfaceMuted,
                shape: BoxShape.circle,
              ),
              child: Icon(icon, size: 18, color: accent),
            ),
            const SizedBox(width: Space.sm),
            Flexible(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    title,
                    style: theme.textTheme.bodyMedium?.copyWith(
                      fontWeight: FontWeight.w600,
                      color: missed ? p.brand : p.textPrimary,
                    ),
                  ),
                  Text(
                    detail == null ? time : '$detail · $time',
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: p.textSecondary,
                    ),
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
