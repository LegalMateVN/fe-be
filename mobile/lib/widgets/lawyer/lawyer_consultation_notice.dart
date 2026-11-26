import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../consultation/instant_countdown.dart';

// What the consultation's status means for the lawyer, as lawyerNotice on
// the web: what to do and until when (a live countdown for an instant
// request), that the outcome is overdue, where the earning is, why it
// ended.
class LawyerConsultationNotice extends StatelessWidget {
  const LawyerConsultationNotice({super.key, required this.consultation});

  final LawyerConsultationDetail consultation;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final c = consultation;
    final style = Theme.of(context).textTheme.bodyMedium
        ?.copyWith(color: p.textPrimary);
    final earning = formatVnd(c.lawyerEarning, l10n.localeName);
    final reason = c.cancelReason == null || c.cancelReason!.isEmpty
        ? null
        : l10n.consultationReason(c.cancelReason!);
    final overdue = c.isOverdue(DateTime.now());
    final (background, lines) = switch (c.status) {
      ConsultationStatus.requested => (
        p.warningSoft,
        c.mode == ConsultationMode.instant
            ? <Object>[
                Text.rich(
                  TextSpan(
                    text: '${l10n.lawyerNoticeInstantRequested} ',
                    children: [
                      WidgetSpan(
                        alignment: PlaceholderAlignment.baseline,
                        baseline: TextBaseline.alphabetic,
                        child: InstantCountdown(
                          respondBy: c.respondBy,
                          whenOver: l10n.lawyerInstantTimeUp,
                          style: style,
                        ),
                      ),
                    ],
                  ),
                  style: style,
                ),
              ]
            : [l10n.lawyerNoticeRequested(formatDateTime(c.respondBy))],
      ),
      ConsultationStatus.confirmed => (
        p.infoSoft,
        [l10n.lawyerNoticeConfirmed],
      ),
      ConsultationStatus.inProgress || ConsultationStatus.awaitingSummary => (
        overdue ? p.warningSoft : p.infoSoft,
        [overdue ? l10n.lawyerNoticeOverdue : l10n.lawyerNoticeInProgress],
      ),
      ConsultationStatus.completed => (
        p.successSoft,
        [
          switch (c.settlementStatus) {
            SettlementStatus.settled => l10n.lawyerNoticeSettled(earning),
            SettlementStatus.refunded => l10n.lawyerNoticeFullyRefunded,
            SettlementStatus.partiallyRefunded =>
              l10n.lawyerNoticePartlyRefunded(
                formatVnd(c.dispute?.refundAmount ?? 0, l10n.localeName),
              ),
            _ => l10n.lawyerNoticeReleased(
              earning,
              c.settleAt == null ? '—' : formatDateTime(c.settleAt!),
            ),
          },
        ],
      ),
      ConsultationStatus.rejected => (
        p.surfaceMuted,
        [l10n.lawyerNoticeRejected, ?reason],
      ),
      ConsultationStatus.expired => (
        p.surfaceMuted,
        [l10n.lawyerNoticeExpired],
      ),
      ConsultationStatus.cancelled => (
        p.surfaceMuted,
        [
          switch (c.cancelledBy) {
            _ when c.lawyerNoShow => l10n.lawyerNoticeNoShow,
            CancelledBy.admin => l10n.lawyerNoticeCancelledByAdmin,
            CancelledBy.lawyer => l10n.lawyerNoticeCancelledByYou,
            _ => l10n.lawyerNoticeCancelledByClient,
          },
          ?reason,
        ],
      ),
      ConsultationStatus.disputed => (
        p.warningSoft,
        [l10n.lawyerNoticeDisputed],
      ),
    };
    return Container(
      key: const Key('lawyerConsultation.notice'),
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
