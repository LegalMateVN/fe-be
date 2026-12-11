import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import 'instant_countdown.dart';

// What the client's consultation status means for them, as clientNotice on
// the web: who to wait for and until when (a live countdown for an instant
// request), why it ended, what was refunded.
class ConsultationNotice extends StatelessWidget {
  const ConsultationNotice({super.key, required this.consultation});

  final ClientConsultation consultation;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final c = consultation;
    final style = Theme.of(context).textTheme.bodyMedium
        ?.copyWith(color: p.textPrimary);
    final refunded = l10n.consultationRefunded(
      formatVnd(c.paidAmount, l10n.localeName),
    );
    final reason = c.cancelReason == null || c.cancelReason!.isEmpty
        ? null
        : l10n.consultationReason(c.cancelReason!);
    final (background, lines) = switch (c.status) {
      ConsultationStatus.requested => (
        p.warningSoft,
        c.mode == ConsultationMode.instant
            ? <Object>[
                Text.rich(
                  TextSpan(
                    text: '${l10n.consultationNoticeInstantRequested} ',
                    children: [
                      WidgetSpan(
                        alignment: PlaceholderAlignment.baseline,
                        baseline: TextBaseline.alphabetic,
                        child: InstantCountdown(
                          respondBy: c.respondBy,
                          whenOver: l10n.consultationNoticeInstantRunningOut,
                          style: style,
                        ),
                      ),
                    ],
                  ),
                  style: style,
                ),
              ]
            : [l10n.consultationNoticeRequested(formatDateTime(c.respondBy))],
      ),
      ConsultationStatus.confirmed => (
        p.infoSoft,
        [l10n.consultationNoticeConfirmed],
      ),
      ConsultationStatus.inProgress => (
        p.infoSoft,
        [l10n.consultationNoticeInProgress],
      ),
      ConsultationStatus.awaitingSummary => (
        p.infoSoft,
        [l10n.consultationNoticeAwaitingSummary],
      ),
      ConsultationStatus.completed => (
        p.successSoft,
        [
          l10n.consultationNoticeCompleted(
            c.completedAt == null ? '—' : formatDateTime(c.completedAt!),
          ),
          if (c.settlementStatus == SettlementStatus.refunded ||
              c.settlementStatus == SettlementStatus.partiallyRefunded)
            l10n.consultationNoticeDisputeRefunded,
        ],
      ),
      ConsultationStatus.rejected => (
        p.surfaceMuted,
        [l10n.consultationNoticeRejected, ?reason, refunded],
      ),
      ConsultationStatus.expired => (
        p.surfaceMuted,
        [
          c.mode == ConsultationMode.instant
              ? l10n.consultationNoticeInstantExpired
              : l10n.consultationNoticeExpired,
          refunded,
        ],
      ),
      ConsultationStatus.cancelled => (
        p.surfaceMuted,
        [
          switch (c.cancelledBy) {
            _ when c.lawyerNoShow => l10n.consultationNoticeLawyerNoShow,
            CancelledBy.admin => l10n.consultationNoticeCancelledByAdmin,
            CancelledBy.lawyer => l10n.consultationNoticeCancelledByLawyer,
            _ => l10n.consultationNoticeCancelledByYou,
          },
          ?reason,
          refunded,
        ],
      ),
      ConsultationStatus.disputed => (
        p.warningSoft,
        [l10n.consultationNoticeDisputed],
      ),
    };
    return Container(
      key: const Key('consultation.notice'),
      width: double.infinity,
      padding: const EdgeInsets.all(Space.sm),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(Radii.md),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 4,
        children: [
          for (final line in lines)
            line is Widget ? line : Text('$line', style: style),
        ],
      ),
    );
  }
}
