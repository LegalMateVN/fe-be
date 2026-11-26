import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_avatar.dart';
import '../ui/rating_stars.dart';

// Lines of a comment shown before "Xem thêm".
const _collapsedLines = 4;

// One review: who (masked, or anonymous), the stars, the service it was
// about (Shopee's "Phân loại"), the comment — folded past a few lines —
// and when.
class ReviewTile extends StatefulWidget {
  const ReviewTile({super.key, required this.review});

  final LawyerReview review;

  @override
  State<ReviewTile> createState() => _ReviewTileState();
}

class _ReviewTileState extends State<ReviewTile> {
  var _expanded = false;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final review = widget.review;
    final name = review.reviewerName ?? l10n.anonymousReviewer;
    final comment = review.comment ?? '';
    return Container(
      key: Key('review.${review.id}'),
      padding: const EdgeInsets.symmetric(vertical: Space.sm),
      decoration: BoxDecoration(
        border: Border(top: BorderSide(color: p.border)),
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
                const SizedBox(height: 2),
                RatingStars(filled: review.rating, size: 14),
                if (review.serviceName.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(
                    l10n.reviewsService(review.serviceName),
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: p.textSecondary,
                    ),
                  ),
                ],
                if (comment.isNotEmpty) ...[
                  const SizedBox(height: Space.xxs),
                  LayoutBuilder(
                    builder: (context, constraints) {
                      final style = theme.textTheme.bodyMedium;
                      final painter = TextPainter(
                        text: TextSpan(text: comment, style: style),
                        maxLines: _collapsedLines,
                        textDirection: Directionality.of(context),
                        textScaler: MediaQuery.textScalerOf(context),
                      )..layout(maxWidth: constraints.maxWidth);
                      final long = painter.didExceedMaxLines;
                      painter.dispose();
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            comment,
                            style: style,
                            maxLines: _expanded || !long
                                ? null
                                : _collapsedLines,
                            overflow: _expanded || !long
                                ? null
                                : TextOverflow.ellipsis,
                          ),
                          if (long)
                            GestureDetector(
                              key: Key('review.${review.id}.more'),
                              onTap: () =>
                                  setState(() => _expanded = !_expanded),
                              child: Padding(
                                padding: const EdgeInsets.only(top: 2),
                                child: Text(
                                  _expanded
                                      ? l10n.reviewsReadLess
                                      : l10n.reviewsReadMore,
                                  style: theme.textTheme.labelMedium?.copyWith(
                                    color: p.brand,
                                  ),
                                ),
                              ),
                            ),
                        ],
                      );
                    },
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
