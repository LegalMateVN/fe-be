import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../services/api_exception.dart';
import '../../state/lawyer_state.dart';
import '../../utils/format.dart';
import '../../widgets/async_states.dart';

// Score, stars breakdown and the reviews, newest first, a few at a time.
class LawyerReviewsSection extends ConsumerStatefulWidget {
  const LawyerReviewsSection({super.key, required this.lawyer});

  final LawyerProfile lawyer;

  @override
  ConsumerState<LawyerReviewsSection> createState() =>
      _LawyerReviewsSectionState();
}

class _LawyerReviewsSectionState extends ConsumerState<LawyerReviewsSection> {
  final _reviews = <LawyerReview>[];
  int _page = 0;
  bool _hasMore = true;
  bool _loading = false;
  ApiException? _error;

  @override
  void initState() {
    super.initState();
    if (widget.lawyer.reviewCount > 0) _loadMore();
  }

  Future<void> _loadMore() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final page = await ref
          .read(lawyerDirectoryServiceProvider)
          .reviews(widget.lawyer.slug, page: _page + 1);
      if (!mounted) return;
      setState(() {
        _reviews.addAll(page.items);
        _page = page.page;
        _hasMore = page.hasMore;
      });
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final lawyer = widget.lawyer;
    final muted = theme.textTheme.bodySmall?.copyWith(
      color: theme.colorScheme.onSurfaceVariant,
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionTitle(l10n.reviewsTitle),
        const SizedBox(height: 8),
        if (lawyer.reviewCount == 0)
          Text(l10n.reviewsEmpty, style: muted)
        else ...[
          Row(
            children: [
              Column(
                children: [
                  Text(
                    formatRating(lawyer.avgRating, l10n.localeName),
                    style: theme.textTheme.displaySmall?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  _Stars(lawyer.avgRating.round()),
                  const SizedBox(height: 2),
                  Text(
                    l10n.lawyerReviewCount(lawyer.reviewCount),
                    style: muted,
                  ),
                ],
              ),
              const SizedBox(width: 20),
              Expanded(
                child: Column(
                  children: [
                    for (var star = 5; star >= 1; star--)
                      _BreakdownRow(
                        star: star,
                        count: lawyer.ratingBreakdown[star] ?? 0,
                        total: lawyer.reviewCount,
                      ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          for (final review in _reviews) _ReviewTile(review),
          if (_error != null && _reviews.isEmpty)
            LoadError(error: _error, onRetry: _loadMore)
          else if (_loading)
            const Padding(
              padding: EdgeInsets.all(12),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_hasMore)
            OutlinedButton(
              key: const Key('profile.moreReviews'),
              onPressed: _loadMore,
              child: Text(l10n.reviewsMore),
            ),
        ],
      ],
    );
  }
}

class _Stars extends StatelessWidget {
  const _Stars(this.filled, {this.size = 16});

  final int filled;
  final double size;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      for (var i = 1; i <= 5; i++)
        Icon(
          i <= filled ? Icons.star_rounded : Icons.star_outline_rounded,
          size: size,
          color: const Color(0xFFF59E0B),
        ),
    ],
  );
}

class _BreakdownRow extends StatelessWidget {
  const _BreakdownRow({
    required this.star,
    required this.count,
    required this.total,
  });

  final int star;
  final int count;
  final int total;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 2),
    child: Row(
      children: [
        SizedBox(width: 14, child: Text('$star')),
        const Icon(Icons.star_rounded, size: 14, color: Color(0xFFF59E0B)),
        const SizedBox(width: 6),
        Expanded(
          child: ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
              value: total == 0 ? 0 : count / total,
              minHeight: 6,
              color: const Color(0xFFF59E0B),
            ),
          ),
        ),
        SizedBox(width: 36, child: Text('$count', textAlign: TextAlign.end)),
      ],
    ),
  );
}

class _ReviewTile extends StatelessWidget {
  const _ReviewTile(this.review);

  final LawyerReview review;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final muted = theme.textTheme.bodySmall?.copyWith(
      color: theme.colorScheme.onSurfaceVariant,
    );
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 12),
      decoration: BoxDecoration(
        border: Border(top: BorderSide(color: theme.dividerColor)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  review.reviewerName ?? l10n.anonymousReviewer,
                  style: theme.textTheme.titleSmall,
                ),
              ),
              Text(formatDate(review.createdAt), style: muted),
            ],
          ),
          const SizedBox(height: 4),
          _Stars(review.rating, size: 14),
          if (review.comment?.isNotEmpty ?? false) ...[
            const SizedBox(height: 6),
            Text(review.comment!),
          ],
          const SizedBox(height: 4),
          Text(review.serviceName, style: muted),
        ],
      ),
    );
  }
}
