import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/account.dart';
import '../../models/practice_profile.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';
import '../ui/form_banner.dart';
import '../ui/status_pill.dart';
import '../ui/titled_card.dart';
import 'practice_files.dart';

// Where the review stands, as the web's LawyerStatusBanner: the status,
// what it means, the rejection reason, the checklist "Gửi duyệt" waits
// for, and that button while the status allows it.
class PracticeStatusCard extends StatelessWidget {
  const PracticeStatusCard({
    super.key,
    required this.profile,
    required this.submitting,
    required this.onSubmit,
    this.submitError,
  });

  final MyPracticeProfile profile;
  final bool submitting;
  final VoidCallback onSubmit;
  final String? submitError;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final status = profile.verificationStatus;
    final missing = profile.missingRequirements.toSet();
    final (tone, icon, color, body) = switch (status) {
      VerificationStatus.draft => (
        StatusTone.neutral,
        Icons.edit_note_rounded,
        p.textSecondary,
        l10n.practiceStatusDraftBody,
      ),
      VerificationStatus.pending => (
        StatusTone.warning,
        Icons.hourglass_top_rounded,
        p.warning,
        l10n.practiceStatusPendingBody,
      ),
      VerificationStatus.approved => (
        StatusTone.success,
        Icons.verified_rounded,
        p.success,
        l10n.practiceStatusApprovedBody,
      ),
      VerificationStatus.rejected => (
        StatusTone.brand,
        Icons.error_outline_rounded,
        p.brand,
        l10n.practiceStatusRejectedBody,
      ),
    };
    final showChecklist =
        status == VerificationStatus.draft ||
        status == VerificationStatus.rejected;
    return TitledCard(
      key: const Key('practice.status'),
      title: l10n.practiceStatusTitle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(icon, color: color),
              const SizedBox(width: Space.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    StatusPill(
                      key: const Key('practice.statusPill'),
                      label: status.label(l10n),
                      tone: tone,
                    ),
                    const SizedBox(height: Space.xs),
                    Text(body, style: theme.textTheme.bodyMedium),
                    if (status == VerificationStatus.pending &&
                        profile.submittedAt != null)
                      Padding(
                        padding: const EdgeInsets.only(top: Space.xxs),
                        child: Text(
                          l10n.practiceSubmittedAt(
                            formatDateTime(profile.submittedAt!),
                          ),
                          style: theme.textTheme.bodySmall,
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
          if (status == VerificationStatus.rejected &&
              (profile.rejectionReason?.isNotEmpty ?? false)) ...[
            const SizedBox(height: Space.sm),
            FormBanner.error(
              l10n.practiceRejectionReason(profile.rejectionReason!),
              key: const Key('practice.rejectionReason'),
            ),
          ],
          if (showChecklist) ...[
            const SizedBox(height: Space.md),
            Divider(height: 1, color: p.border),
            const SizedBox(height: Space.sm),
            Text(
              missing.isEmpty
                  ? l10n.practiceChecklistComplete
                  : l10n.practiceChecklistTitle,
              style: theme.textTheme.titleSmall,
            ),
            const SizedBox(height: Space.xs),
            for (final requirement in ProfileRequirement.values)
              _ChecklistRow(
                key: Key('practice.requirement.${requirement.name}'),
                label: requirement.label(l10n),
                done: !missing.contains(requirement),
              ),
          ],
          if (submitError != null) ...[
            const SizedBox(height: Space.sm),
            FormBanner.error(
              submitError!,
              key: const Key('practice.submitError'),
            ),
          ],
          if (profile.permissions.canSubmitForReview) ...[
            const SizedBox(height: Space.md),
            AppButton(
              key: const Key('practice.submit'),
              label: status == VerificationStatus.rejected
                  ? l10n.practiceResubmit
                  : l10n.practiceSubmit,
              icon: Icons.send_rounded,
              variant: AppButtonVariant.brand,
              loading: submitting,
              onPressed: missing.isEmpty ? onSubmit : null,
            ),
          ],
        ],
      ),
    );
  }
}

class _ChecklistRow extends StatelessWidget {
  const _ChecklistRow({super.key, required this.label, required this.done});

  final String label;
  final bool done;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        children: [
          Icon(
            done ? Icons.check_circle_rounded : Icons.radio_button_unchecked,
            size: 18,
            color: done ? p.success : p.textSecondary,
          ),
          const SizedBox(width: Space.xs),
          Expanded(
            child: Text(
              label,
              style: theme.textTheme.bodyMedium?.copyWith(
                color: done ? p.textSecondary : null,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
