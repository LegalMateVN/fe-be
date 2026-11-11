import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/booking_slots.dart';
import '../../utils/format.dart';
import '../ui/app_avatar.dart';
import '../ui/app_card.dart';
import 'consultation_status_pill.dart';

// One booking in the "Lịch hẹn" tab, as the web's ConsultationRow: the
// lawyer and the status, the service and the time, the price, and the
// answer deadline of a request still waiting.
class ConsultationTile extends StatelessWidget {
  const ConsultationTile({
    super.key,
    required this.consultation,
    required this.onTap,
  });

  final ClientConsultation consultation;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final c = consultation;
    final name = c.lawyer.name ?? l10n.consultationDeletedAccount;
    return AppCard(
      key: Key('consultation.${c.slug}'),
      onTap: onTap,
      bordered: false,
      shadow: true,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AppAvatar(name: name, imageUrl: c.lawyer.avatarUrl, size: 44),
          const SizedBox(width: Space.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name, style: theme.textTheme.titleSmall),
                const SizedBox(height: 2),
                Text(
                  c.serviceName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.bodySmall,
                ),
                const SizedBox(height: Space.xs),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.schedule_rounded, size: 16, color: p.brand),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        formatConsultationTime(
                          c.startAt,
                          c.endAt,
                          l10n.localeName,
                        ),
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: p.textPrimary,
                        ),
                      ),
                    ),
                  ],
                ),
                if (c.status == ConsultationStatus.requested) ...[
                  const SizedBox(height: 4),
                  Text(
                    l10n.consultationsWaitingUntil(formatDateTime(c.respondBy)),
                    style: theme.textTheme.bodySmall,
                  ),
                ],
                const SizedBox(height: Space.xs),
                Row(
                  children: [
                    Flexible(
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: ConsultationStatusPill(status: c.status),
                      ),
                    ),
                    const SizedBox(width: Space.sm),
                    Text(
                      formatVnd(c.price, l10n.localeName),
                      style: theme.textTheme.titleSmall,
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
