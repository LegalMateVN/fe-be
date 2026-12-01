import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../lawyers/availability_pill.dart';
import '../lawyers/rating_line.dart';
import '../ui/app_avatar.dart';
import '../ui/app_card.dart';
import '../ui/status_pill.dart';
import '../ui/verified_badge.dart';

// The lawyer's card on the profile's red header, avatar rising out of it
// like Tammi's profile card.
class LawyerHeroCard extends StatelessWidget {
  const LawyerHeroCard({super.key, required this.lawyer});

  final LawyerProfile lawyer;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 44),
          child: AppCard(
            bordered: false,
            shadow: true,
            padding: const EdgeInsets.fromLTRB(
              Space.lg,
              56,
              Space.lg,
              Space.lg,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        '${l10n.lawyerPrefix} ${lawyer.name}',
                        style: theme.textTheme.headlineSmall,
                      ),
                    ),
                    const SizedBox(width: 6),
                    const VerifiedBadge(size: 22),
                  ],
                ),
                if (lawyer.lawFirm != null) ...[
                  const SizedBox(height: 2),
                  Text(lawyer.lawFirm!, style: theme.textTheme.bodySmall),
                ],
                const SizedBox(height: Space.sm),
                Wrap(
                  spacing: Space.xs,
                  runSpacing: Space.xs,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    AvailabilityPill(lawyer.availability),
                    if (!lawyer.isAcceptingRequests)
                      StatusPill(
                        label: l10n.notAcceptingShort,
                        tone: StatusTone.warning,
                      ),
                  ],
                ),
                const SizedBox(height: Space.sm),
                RatingLine(rating: lawyer.avgRating, count: lawyer.reviewCount),
                const SizedBox(height: Space.xs),
                Text(
                  l10n.completedSessions(lawyer.completedCount),
                  style: theme.textTheme.bodySmall,
                ),
              ],
            ),
          ),
        ),
        Positioned(
          left: Space.lg,
          top: 0,
          child: Container(
            padding: const EdgeInsets.all(3),
            decoration: BoxDecoration(color: p.surface, shape: BoxShape.circle),
            child: AppAvatar(
              name: lawyer.name,
              imageUrl: lawyer.avatarUrl,
              size: 88,
              solid: true,
              viewable: true,
            ),
          ),
        ),
      ],
    );
  }
}
