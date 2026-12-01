import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/rating_stars.dart';
import '../ui/status_pill.dart';

// The client's review as sent: stars, when, anonymous or not, the comment,
// and whether an admin hid it.
class ReviewView extends StatelessWidget {
  const ReviewView({super.key, required this.review});

  final ConsultationReview review;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    return Column(
      key: const Key('review.view'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: Space.xs,
          runSpacing: 4,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            RatingStars(filled: review.rating, size: 20),
            Text('${review.rating}/5', style: theme.textTheme.titleSmall),
            Text(
              formatDateTime(review.updatedAt),
              style: theme.textTheme.bodySmall,
            ),
            if (review.isAnonymous)
              StatusPill(label: l10n.consultationReviewAnonymousBadge),
          ],
        ),
        if (review.comment?.isNotEmpty ?? false) ...[
          const SizedBox(height: Space.xs),
          Text(review.comment!, style: theme.textTheme.bodyMedium),
        ],
        if (review.isHidden) ...[
          const SizedBox(height: Space.xs),
          Row(
            children: [
              Icon(Icons.visibility_off_outlined, size: 16, color: p.warning),
              const SizedBox(width: 4),
              Expanded(
                child: Text(
                  l10n.consultationReviewHidden,
                  style: theme.textTheme.bodySmall?.copyWith(color: p.warning),
                ),
              ),
            ],
          ),
        ],
      ],
    );
  }
}
