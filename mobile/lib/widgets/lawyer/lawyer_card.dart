import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../router/app_router.dart';
import '../../utils/format.dart';
import 'availability_badge.dart';
import 'lawyer_avatar.dart';
import 'rating_line.dart';

// A lawyer in a list (search, home, the AI assistant's suggestions); opens
// the public profile.
class LawyerCard extends StatelessWidget {
  const LawyerCard({super.key, required this.lawyer, this.compact = false});

  final LawyerSummary lawyer;
  // No bio and practice areas: the AI assistant's suggestions.
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final muted = theme.textTheme.bodySmall?.copyWith(
      color: theme.colorScheme.onSurfaceVariant,
    );
    final details = [
      if (lawyer.yearsOfExperience != null)
        l10n.lawyerYears(lawyer.yearsOfExperience!),
      ?lawyer.province,
    ].join(' · ');

    return Card.outlined(
      key: Key('lawyer.${lawyer.slug}'),
      margin: EdgeInsets.zero,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.push(Routes.lawyerProfile(lawyer.slug)),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  LawyerAvatar(
                    name: lawyer.name,
                    avatarUrl: lawyer.avatarUrl,
                    radius: compact ? 22 : 28,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Flexible(
                              child: Text(
                                '${l10n.lawyerPrefix} ${lawyer.name}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: theme.textTheme.titleSmall?.copyWith(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            const SizedBox(width: 4),
                            Icon(
                              Icons.verified,
                              size: 16,
                              color: theme.colorScheme.primary,
                            ),
                          ],
                        ),
                        if (details.isNotEmpty) ...[
                          const SizedBox(height: 2),
                          Text(details, style: muted),
                        ],
                        const SizedBox(height: 4),
                        RatingLine(
                          rating: lawyer.avgRating,
                          count: lawyer.reviewCount,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              if (!compact) ...[
                if (lawyer.practiceAreas.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      for (final area in lawyer.practiceAreas)
                        _AreaChip(area.label(l10n.localeName)),
                    ],
                  ),
                ],
                if (lawyer.bio?.isNotEmpty ?? false) ...[
                  const SizedBox(height: 10),
                  Text(
                    lawyer.bio!,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodySmall,
                  ),
                ],
              ],
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: AvailabilityBadge(
                      lawyer.availability,
                      hideOffline: true,
                    ),
                  ),
                  if (lawyer.priceFrom != null)
                    Text(
                      l10n.lawyerPriceFrom(
                        formatVnd(lawyer.priceFrom!, l10n.localeName),
                      ),
                      style: theme.textTheme.labelLarge?.copyWith(
                        color: theme.colorScheme.primary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _AreaChip extends StatelessWidget {
  const _AreaChip(this.label);

  final String label;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: scheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(6),
      ),
      child: Text(label, style: Theme.of(context).textTheme.labelSmall),
    );
  }
}
