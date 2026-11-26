import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../models/review_filter.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_chip.dart';
import '../ui/rating_stars.dart';

// The score box at the top of the reviews page, as Shopee's: "4.9 / 5",
// the stars, how many reviews and the share of clients who gave 4 or 5.
class ReviewScoreBox extends StatelessWidget {
  const ReviewScoreBox({super.key, required this.lawyer});

  final LawyerProfile lawyer;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final total = lawyer.reviewCount;
    final happy =
        (lawyer.ratingBreakdown[4] ?? 0) + (lawyer.ratingBreakdown[5] ?? 0);
    return Container(
      key: const Key('reviews.score'),
      padding: const EdgeInsets.all(Space.md),
      decoration: BoxDecoration(
        color: p.surfaceMuted,
        borderRadius: BorderRadius.circular(Radii.md),
      ),
      child: Row(
        children: [
          Text.rich(
            TextSpan(
              text: formatRating(lawyer.avgRating, l10n.localeName),
              style: theme.textTheme.headlineMedium?.copyWith(
                fontWeight: FontWeight.w800,
              ),
              children: [
                TextSpan(
                  text: ' / 5',
                  style: theme.textTheme.titleSmall?.copyWith(
                    color: p.textSecondary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: Space.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                RatingStars(filled: lawyer.avgRating.round(), size: 18),
                const SizedBox(height: 2),
                Text(
                  total == 0
                      ? l10n.reviewsCount(0)
                      : '${l10n.reviewsCount(total)} · '
                            '${l10n.reviewsSatisfied((happy * 100 / total).round())}',
                  style: theme.textTheme.bodySmall,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// The three boxes under the score: everything, the ones with a comment,
// and the number of stars (a sheet), each with its count, as Shopee's
// "Tất cả / Có hình ảnh / Sao ▾".
class ReviewFilterBoxes extends StatelessWidget {
  const ReviewFilterBoxes({
    super.key,
    required this.lawyer,
    required this.filter,
    required this.onChanged,
  });

  final LawyerProfile lawyer;
  final ReviewFilter filter;
  final ValueChanged<ReviewFilter> onChanged;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final rating = filter.rating;
    return Row(
      children: [
        Expanded(
          child: _FilterBox(
            key: const Key('reviews.filter.all'),
            label: l10n.reviewsFilterAll,
            detail: '(${lawyer.reviewCount})',
            selected: rating == null && !filter.withComment,
            onTap: () => onChanged(
              filter.copyWith(rating: () => null, withComment: false),
            ),
          ),
        ),
        const SizedBox(width: Space.xs),
        Expanded(
          child: _FilterBox(
            key: const Key('reviews.filter.withComment'),
            label: l10n.reviewsFilterWithComment,
            detail: '(${lawyer.commentedReviewCount})',
            selected: filter.withComment,
            onTap: () =>
                onChanged(filter.copyWith(withComment: !filter.withComment)),
          ),
        ),
        const SizedBox(width: Space.xs),
        Expanded(
          child: _FilterBox(
            key: const Key('reviews.filter.stars'),
            label: l10n.reviewsFilterStars,
            leading: Icons.star_rounded,
            trailing: Icons.expand_more_rounded,
            detail: rating == null
                ? l10n.reviewsFilterAll
                : l10n.reviewsStarOption(rating),
            selected: rating != null,
            onTap: () async {
              final picked = await StarFilterSheet.show(
                context,
                lawyer: lawyer,
                current: rating,
              );
              if (picked != null) {
                onChanged(filter.copyWith(rating: () => picked.rating));
              }
            },
          ),
        ),
      ],
    );
  }
}

class _FilterBox extends StatelessWidget {
  const _FilterBox({
    super.key,
    required this.label,
    required this.detail,
    required this.selected,
    required this.onTap,
    this.leading,
    this.trailing,
  });

  final String label;
  // Around the label: the star and the arrow of "Sao ★ ▾".
  final IconData? leading;
  final IconData? trailing;
  final String detail;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final theme = Theme.of(context);
    final color = selected ? p.brand : p.textPrimary;
    return Material(
      color: p.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Radii.sm),
        side: BorderSide(
          color: selected ? p.brand : p.border,
          width: selected ? 1.5 : 1,
        ),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: Space.xxs,
            vertical: Space.xs,
          ),
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Flexible(
                    child: Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: color,
                      ),
                    ),
                  ),
                  if (leading != null) ...[
                    const SizedBox(width: 2),
                    Icon(leading, size: 16, color: p.star),
                  ],
                  if (trailing != null) Icon(trailing, size: 18, color: color),
                ],
              ),
              Text(
                detail,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.bodySmall?.copyWith(
                  color: selected ? p.brand : p.textSecondary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// The order, as chips under the boxes.
class ReviewSortChips extends StatelessWidget {
  const ReviewSortChips({
    super.key,
    required this.filter,
    required this.onChanged,
  });

  final ReviewFilter filter;
  final ValueChanged<ReviewFilter> onChanged;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    String label(ReviewSort sort) => switch (sort) {
      ReviewSort.newest => l10n.reviewsSortNewest,
      ReviewSort.highest => l10n.reviewsSortHighest,
      ReviewSort.lowest => l10n.reviewsSortLowest,
    };
    // One line: sideways when the screen is narrow.
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          for (final sort in ReviewSort.values) ...[
            if (sort != ReviewSort.values.first)
              const SizedBox(width: Space.xs),
            AppChip(
              key: Key('reviews.sort.${sort.value}'),
              label: label(sort),
              selected: filter.sort == sort,
              onTap: () => onChanged(filter.copyWith(sort: sort)),
            ),
          ],
        ],
      ),
    );
  }
}

// Picks a number of stars, each with how many reviews have it; pops
// (rating: null) for every rating, null when dismissed.
class StarFilterSheet extends StatelessWidget {
  const StarFilterSheet({super.key, required this.lawyer, this.current});

  final LawyerProfile lawyer;
  final int? current;

  static Future<({int? rating})?> show(
    BuildContext context, {
    required LawyerProfile lawyer,
    int? current,
  }) => showModalBottomSheet<({int? rating})>(
    context: context,
    useRootNavigator: true,
    builder: (_) => StarFilterSheet(lawyer: lawyer, current: current),
  );

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    Widget option(int? rating, Widget title, int count) => ListTile(
      key: Key('reviews.stars.${rating ?? 'all'}'),
      contentPadding: const EdgeInsets.symmetric(horizontal: Space.page),
      title: Row(
        children: [
          title,
          const SizedBox(width: Space.xs),
          Text(
            '($count)',
            style: theme.textTheme.bodySmall?.copyWith(color: p.textSecondary),
          ),
        ],
      ),
      trailing: rating == current
          ? Icon(Icons.check_circle_rounded, color: p.brand)
          : null,
      enabled: rating == null || count > 0,
      onTap: () => Navigator.pop(context, (rating: rating)),
    );
    return SafeArea(
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(
                Space.page,
                0,
                Space.page,
                Space.xs,
              ),
              child: Text(
                l10n.reviewsStarsTitle,
                style: theme.textTheme.headlineSmall,
              ),
            ),
            option(null, Text(l10n.reviewsFilterAll), lawyer.reviewCount),
            for (var star = 5; star >= 1; star--)
              option(
                star,
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    RatingStars(filled: star),
                    const SizedBox(width: Space.xs),
                    Text(l10n.reviewsStarOption(star)),
                  ],
                ),
                lawyer.ratingBreakdown[star] ?? 0,
              ),
            const SizedBox(height: Space.sm),
          ],
        ),
      ),
    );
  }
}
