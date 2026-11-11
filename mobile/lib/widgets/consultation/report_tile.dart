import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/status_pill.dart';

String reportCategoryLabel(AppLocalizations l10n, ReportCategory category) =>
    switch (category) {
      ReportCategory.misconduct => l10n.consultationReportCategoryMisconduct,
      ReportCategory.quality => l10n.consultationReportCategoryQuality,
      ReportCategory.disputeRefund => l10n.consultationReportCategoryDispute,
      ReportCategory.other => l10n.consultationReportCategoryOther,
    };

// A report or dispute the client filed: what about, where it stands and,
// once decided, the admin's answer (and the refund of an upheld dispute).
class ReportTile extends StatelessWidget {
  const ReportTile({super.key, required this.report});

  final ConsultationReport report;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final (status, tone) = switch (report.status) {
      ReportStatus.open => (
        l10n.consultationReportStatusOpen,
        StatusTone.warning,
      ),
      ReportStatus.reviewing => (
        l10n.consultationReportStatusReviewing,
        StatusTone.info,
      ),
      ReportStatus.resolved => (
        l10n.consultationReportStatusResolved,
        StatusTone.success,
      ),
      ReportStatus.dismissed => (
        l10n.consultationReportStatusDismissed,
        StatusTone.neutral,
      ),
    };
    final dispute = report.category == ReportCategory.disputeRefund;
    return Container(
      key: Key('report.${report.id}'),
      padding: const EdgeInsets.all(Space.sm),
      decoration: BoxDecoration(
        // A dispute is about money: tinted, to stand apart from reports.
        color: dispute ? p.brandSoft : null,
        border: Border.all(color: dispute ? p.brandSoft : p.border),
        borderRadius: BorderRadius.circular(Radii.md),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: Space.xs,
            runSpacing: 4,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              // A dispute's block already says what it is.
              if (!dispute)
                Text(
                  reportCategoryLabel(l10n, report.category),
                  style: theme.textTheme.titleSmall,
                ),
              StatusPill(label: status, tone: tone),
              Text(
                formatDateTime(report.createdAt),
                style: theme.textTheme.bodySmall,
              ),
            ],
          ),
          const SizedBox(height: Space.xs),
          Text(report.description, style: theme.textTheme.bodyMedium),
          if (report.adminNote?.isNotEmpty ?? false) ...[
            const SizedBox(height: Space.xs),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(Space.xs),
              decoration: BoxDecoration(
                color: p.surfaceMuted,
                borderRadius: BorderRadius.circular(Radii.sm),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    l10n.consultationReportAdminAnswer,
                    style: theme.textTheme.labelSmall,
                  ),
                  Text(report.adminNote!, style: theme.textTheme.bodyMedium),
                  if (report.refundAmount != null)
                    Text(
                      l10n.consultationReportRefunded(
                        formatVnd(report.refundAmount!, l10n.localeName),
                      ),
                      style: theme.textTheme.titleSmall?.copyWith(
                        color: p.success,
                      ),
                    ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
