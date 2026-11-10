import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../theme/tokens/colors.dart';
import '../../utils/format.dart';

// "★ 4,9 (128 đánh giá)" or "Chưa có đánh giá".
class RatingLine extends StatelessWidget {
  const RatingLine({super.key, required this.rating, required this.count});

  final double rating;
  final int count;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    if (count == 0) {
      return Text(l10n.lawyerNoReviews, style: theme.textTheme.bodySmall);
    }
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(Icons.star_rounded, size: 18, color: context.palette.star),
        const SizedBox(width: 2),
        Text(
          formatRating(rating, l10n.localeName),
          style: theme.textTheme.labelLarge,
        ),
        const SizedBox(width: 4),
        Text(l10n.lawyerReviewCount(count), style: theme.textTheme.bodySmall),
      ],
    );
  }
}
