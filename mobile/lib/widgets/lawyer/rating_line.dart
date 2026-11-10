import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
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
    final muted = theme.textTheme.bodySmall?.copyWith(
      color: theme.colorScheme.onSurfaceVariant,
    );
    if (count == 0) return Text(l10n.lawyerNoReviews, style: muted);
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        const Icon(Icons.star_rounded, size: 18, color: Color(0xFFF59E0B)),
        const SizedBox(width: 2),
        Text(
          formatRating(rating, l10n.localeName),
          style: theme.textTheme.bodyMedium?.copyWith(
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(width: 4),
        Text(l10n.lawyerReviewCount(count), style: muted),
      ],
    );
  }
}
