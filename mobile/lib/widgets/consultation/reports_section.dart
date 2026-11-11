import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';
import '../ui/titled_card.dart';
import 'report_sheet.dart';
import 'report_tile.dart';

// Disputing the consultation (money back) and reporting the lawyer (to the
// admins only), each in its own block with what the client already filed
// there, so the two never read as one list.
class ReportsSection extends StatelessWidget {
  const ReportsSection({super.key, required this.consultation});

  final ClientConsultationDetail consultation;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final c = consultation;
    final disputes = [
      for (final r in c.reports)
        if (r.category == ReportCategory.disputeRefund) r,
    ];
    final reports = [
      for (final r in c.reports)
        if (r.category != ReportCategory.disputeRefund) r,
    ];
    // A completed consultation says so when its dispute window is over.
    final showDisputes =
        c.canDispute ||
        disputes.isNotEmpty ||
        c.status == ConsultationStatus.completed;
    final showReports = c.canReport || reports.isNotEmpty;
    return TitledCard(
      key: const Key('consultation.reports'),
      title: l10n.consultationReportsTitle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (showDisputes)
            _Block(
              key: const Key('consultation.disputes'),
              icon: Icons.gavel_rounded,
              color: p.brand,
              title: l10n.consultationDisputeSectionTitle,
              hint: c.canDispute && c.disputeDeadline != null
                  ? l10n.consultationDisputeHint(
                      formatDateTime(c.disputeDeadline!),
                    )
                  : disputes.isEmpty
                  ? l10n.consultationDisputeClosed
                  : null,
              filed: disputes,
              action: c.canDispute
                  ? AppButton(
                      key: const Key('consultation.dispute'),
                      label: l10n.consultationDisputeOpen,
                      icon: Icons.gavel_rounded,
                      variant: AppButtonVariant.brand,
                      compact: true,
                      onPressed: () =>
                          ReportSheet.show(context, c, dispute: true),
                    )
                  : null,
            ),
          if (showDisputes && showReports)
            Divider(height: Space.xl, color: p.border),
          if (showReports)
            _Block(
              key: const Key('consultation.lawyerReports'),
              icon: Icons.flag_outlined,
              color: p.textSecondary,
              title: l10n.consultationReportTitle,
              hint: l10n.consultationReportHint,
              filed: reports,
              action: c.canReport
                  ? AppButton(
                      key: const Key('consultation.report'),
                      label: l10n.consultationReportOpen,
                      icon: Icons.flag_outlined,
                      variant: AppButtonVariant.outline,
                      compact: true,
                      onPressed: () =>
                          ReportSheet.show(context, c, dispute: false),
                    )
                  : null,
            ),
        ],
      ),
    );
  }
}

// One kind of filing: what it is for, what was filed, the button.
class _Block extends StatelessWidget {
  const _Block({
    super.key,
    required this.icon,
    required this.color,
    required this.title,
    required this.filed,
    this.hint,
    this.action,
  });

  final IconData icon;
  final Color color;
  final String title;
  final String? hint;
  final List<ConsultationReport> filed;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Icon(icon, size: 20, color: color),
            const SizedBox(width: Space.xs),
            Expanded(child: Text(title, style: theme.textTheme.titleSmall)),
          ],
        ),
        if (hint != null) ...[
          const SizedBox(height: 4),
          Text(hint!, style: theme.textTheme.bodySmall),
        ],
        for (final report in filed) ...[
          const SizedBox(height: Space.sm),
          ReportTile(report: report),
        ],
        if (action != null) ...[const SizedBox(height: Space.sm), action!],
      ],
    );
  }
}
