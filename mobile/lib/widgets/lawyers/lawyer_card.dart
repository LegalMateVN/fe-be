import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../router/routes.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_avatar.dart';
import '../ui/app_card.dart';
import '../ui/status_pill.dart';
import '../ui/verified_badge.dart';
import 'availability_pill.dart';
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
    final p = context.palette;
    final theme = Theme.of(context);
    final details = [
      if (lawyer.yearsOfExperience != null)
        l10n.lawyerYears(lawyer.yearsOfExperience!),
      ?lawyer.province,
    ].join(' · ');

    return AppCard(
      key: Key('lawyer.${lawyer.slug}'),
      onTap: () => context.push(Routes.lawyerProfile(lawyer.slug)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              AppAvatar(
                name: lawyer.name,
                imageUrl: lawyer.avatarUrl,
                size: compact ? 44 : 56,
              ),
              const SizedBox(width: Space.sm),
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
                            style: theme.textTheme.titleSmall,
                          ),
                        ),
                        const SizedBox(width: 4),
                        const VerifiedBadge(size: 16),
                      ],
                    ),
                    if (details.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(details, style: theme.textTheme.bodySmall),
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
          if (!compact && lawyer.practiceAreas.isNotEmpty) ...[
            const SizedBox(height: Space.sm),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                for (final area in lawyer.practiceAreas)
                  StatusPill(label: area.label(l10n.localeName)),
              ],
            ),
          ],
          if (!compact && (lawyer.bio?.isNotEmpty ?? false)) ...[
            const SizedBox(height: Space.sm),
            Text(
              lawyer.bio!,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.bodySmall,
            ),
          ],
          const SizedBox(height: Space.sm),
          Row(
            children: [
              Expanded(
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: AvailabilityPill(
                    lawyer.availability,
                    hideOffline: true,
                  ),
                ),
              ),
              if (lawyer.priceFrom != null)
                Text(
                  l10n.lawyerPriceFrom(
                    formatVnd(lawyer.priceFrom!, l10n.localeName),
                  ),
                  style: theme.textTheme.labelLarge?.copyWith(color: p.brand),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
