import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_avatar.dart';
import '../ui/rating_stars.dart';

class ReviewTile extends StatelessWidget {
  const ReviewTile({super.key, required this.review});

  final LawyerReview review;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final name = review.reviewerName ?? l10n.anonymousReviewer;
    return Container(
      padding: const EdgeInsets.symmetric(vertical: Space.sm),
      decoration: BoxDecoration(
        border: Border(top: BorderSide(color: context.palette.border)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AppAvatar(name: name, size: 36),
          const SizedBox(width: Space.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(name, style: theme.textTheme.titleSmall),
                    ),
                    Text(
                      formatDate(review.createdAt),
                      style: theme.textTheme.bodySmall,
                    ),
                  ],
                ),
                RatingStars(filled: review.rating, size: 14),
                if (review.comment?.isNotEmpty ?? false) ...[
                  const SizedBox(height: 4),
                  Text(review.comment!, style: theme.textTheme.bodyMedium),
                ],
                const SizedBox(height: 2),
                Text(review.serviceName, style: theme.textTheme.bodySmall),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
