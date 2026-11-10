import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';

// Work or education entries as a small timeline.
class ExperienceList extends StatelessWidget {
  const ExperienceList({super.key, required this.entries});

  final List<LawyerExperience> entries;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      for (var i = 0; i < entries.length; i++)
        _ExperienceEntry(entry: entries[i], last: i == entries.length - 1),
    ],
  );
}

class _ExperienceEntry extends StatelessWidget {
  const _ExperienceEntry({required this.entry, required this.last});

  final LawyerExperience entry;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final from = formatMonthYear(entry.fromDate);
    final to = entry.toDate == null
        ? l10n.present
        : formatMonthYear(entry.toDate);
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Column(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: p.brandSoft,
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  entry.type == ExperienceType.work
                      ? Icons.work_outline_rounded
                      : Icons.school_outlined,
                  size: 18,
                  color: p.brand,
                ),
              ),
              if (!last) Expanded(child: Container(width: 2, color: p.border)),
            ],
          ),
          const SizedBox(width: Space.sm),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: last ? 0 : Space.md),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(entry.title, style: theme.textTheme.titleSmall),
                  Text(entry.organization, style: theme.textTheme.bodyMedium),
                  if (entry.address?.isNotEmpty ?? false)
                    Text(entry.address!, style: theme.textTheme.bodySmall),
                  if (from.isNotEmpty)
                    Text('$from – $to', style: theme.textTheme.bodySmall),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
