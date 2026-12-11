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

// One booking in a "Lịch hẹn" tab, as the web's ConsultationRow: the
// other side and the status, the service and the time, the money, and the
// answer deadline of a request still waiting. The client sees the lawyer
// and the price; the lawyer sees the client and what they earn.
class ConsultationTile extends StatelessWidget {
  ConsultationTile.client({
    super.key,
    required ClientConsultation consultation,
    required this.onTap,
  }) : consultation = consultation,
       person = consultation.lawyer,
       amount = consultation.paidAmount,
       forLawyer = false;

  ConsultationTile.lawyer({
    super.key,
    required LawyerConsultation consultation,
    required this.onTap,
  }) : consultation = consultation,
       person = consultation.client,
       amount = consultation.lawyerEarning,
       forLawyer = true;

  final ConsultationBase consultation;
  final ConsultationPerson person;
  final int amount;
  final bool forLawyer;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final c = consultation;
    final name = person.name ?? l10n.consultationDeletedAccount;
    return AppCard(
      key: Key('consultation.${c.slug}'),
      onTap: onTap,
      bordered: false,
      shadow: true,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AppAvatar(name: name, imageUrl: person.avatarUrl, size: 44),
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
                    forLawyer
                        ? l10n.lawyerConsultationsAnswerBy(
                            formatDateTime(c.respondBy),
                          )
                        : l10n.consultationsWaitingUntil(
                            formatDateTime(c.respondBy),
                          ),
                    style: forLawyer
                        ? theme.textTheme.bodySmall?.copyWith(
                            color: p.warning,
                            fontWeight: FontWeight.w600,
                          )
                        : theme.textTheme.bodySmall,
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
                    // The lawyer's "Bạn nhận" sits above the amount so the
                    // status keeps its width on a narrow phone.
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        if (forLawyer)
                          Text(
                            l10n.lawyerConsultationEarning,
                            style: theme.textTheme.bodySmall,
                          ),
                        Text(
                          formatVnd(amount, l10n.localeName),
                          style: theme.textTheme.titleSmall,
                        ),
                      ],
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
