import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/rating_stars.dart';

// The big score with its stars, beside one bar per star. With
// [onStarTap], a bar opens the reviews of that many stars.
class RatingSummary extends StatelessWidget {
  const RatingSummary({super.key, required this.lawyer, this.onStarTap});

  final LawyerProfile lawyer;
  final ValueChanged<int>? onStarTap;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    return Row(
      children: [
        Column(
          children: [
            Text(
              formatRating(lawyer.avgRating, l10n.localeName),
              style: theme.textTheme.displaySmall?.copyWith(fontSize: 40),
            ),
            RatingStars(filled: lawyer.avgRating.round()),
            const SizedBox(height: 4),
            Text(
              l10n.lawyerReviewCount(lawyer.reviewCount),
              style: theme.textTheme.bodySmall,
            ),
          ],
        ),
        const SizedBox(width: Space.lg),
        Expanded(
          child: Column(
            children: [
              for (var star = 5; star >= 1; star--)
                InkWell(
                  key: Key('rating.bar.$star'),
                  onTap:
                      onStarTap == null ||
                          (lawyer.ratingBreakdown[star] ?? 0) == 0
                      ? null
                      : () => onStarTap!(star),
                  borderRadius: BorderRadius.circular(4),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 2),
                    child: Row(
                      children: [
                        SizedBox(
                          width: 14,
                          child: Text(
                            '$star',
                            style: theme.textTheme.labelSmall,
                          ),
                        ),
                        Icon(Icons.star_rounded, size: 14, color: p.star),
                        const SizedBox(width: 6),
                        Expanded(
                          child: ClipRRect(
                            borderRadius: BorderRadius.circular(4),
                            child: LinearProgressIndicator(
                              value: lawyer.reviewCount == 0
                                  ? 0
                                  : (lawyer.ratingBreakdown[star] ?? 0) /
                                        lawyer.reviewCount,
                              minHeight: 6,
                              color: p.star,
                              backgroundColor: p.surfaceMuted,
                            ),
                          ),
                        ),
                        SizedBox(
                          width: 32,
                          child: Text(
                            '${lawyer.ratingBreakdown[star] ?? 0}',
                            textAlign: TextAlign.end,
                            style: theme.textTheme.labelSmall,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}
