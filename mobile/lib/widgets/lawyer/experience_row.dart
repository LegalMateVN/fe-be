import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';

// One education or work entry, as the web's ExperienceItem: icon, title,
// organization, workplace address and period, with the caller's actions
// on the right (edit / delete, or a badge in a change summary).
class ExperienceRow extends StatelessWidget {
  const ExperienceRow({super.key, required this.experience, this.trailing});

  final LawyerExperience experience;
  final Widget? trailing;

  static String? period(LawyerExperience entry, String present) {
    String? day(String? iso) {
      final date = iso == null ? null : DateTime.tryParse(iso);
      return date == null ? null : formatDate(date);
    }

    if (entry.fromDate == null && entry.toDate == null) return null;
    return '${day(entry.fromDate) ?? '…'} – ${day(entry.toDate) ?? present}';
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final range = period(experience, l10n.present);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: Space.xs),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: p.surfaceMuted,
              borderRadius: BorderRadius.circular(Radii.xs),
            ),
            child: Icon(
              experience.type == ExperienceType.education
                  ? Icons.school_outlined
                  : Icons.work_outline_rounded,
              size: 18,
              color: p.textSecondary,
            ),
          ),
          const SizedBox(width: Space.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(experience.title, style: theme.textTheme.titleSmall),
                Text(
                  experience.organization,
                  style: theme.textTheme.bodyMedium,
                ),
                if (experience.address?.isNotEmpty ?? false)
                  Text(experience.address!, style: theme.textTheme.bodySmall),
                if (range != null)
                  Text(range, style: theme.textTheme.bodySmall),
              ],
            ),
          ),
          if (trailing != null) ...[const SizedBox(width: Space.xs), trailing!],
        ],
      ),
    );
  }
}
