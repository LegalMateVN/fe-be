import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../services/core/api_exception.dart';
import '../../state/lawyer_state.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';
import '../ui/state_views.dart';
import '../ui/titled_card.dart';
import 'rating_summary.dart';
import 'review_tile.dart';

// Score, stars breakdown and the reviews, newest first, a few at a time.
class ReviewsCard extends ConsumerStatefulWidget {
  const ReviewsCard({super.key, required this.lawyer});

  final LawyerProfile lawyer;

  @override
  ConsumerState<ReviewsCard> createState() => _ReviewsCardState();
}

class _ReviewsCardState extends ConsumerState<ReviewsCard> {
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
    final lawyer = widget.lawyer;
    return TitledCard(
      title: l10n.reviewsTitle,
      child: lawyer.reviewCount == 0
          ? EmptyState(
              compact: true,
              icon: Icons.rate_review_outlined,
              title: l10n.reviewsEmptyTitle,
              message: l10n.reviewsEmpty,
            )
          : Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                RatingSummary(lawyer: lawyer),
                const SizedBox(height: Space.md),
                for (final review in _reviews) ReviewTile(review: review),
                if (_error != null && _reviews.isEmpty)
                  ErrorState(error: _error, onRetry: _loadMore, compact: true)
                else if (_loading)
                  const LoadingView(compact: true)
                else if (_hasMore)
                  AppButton(
                    key: const Key('profile.moreReviews'),
                    label: l10n.reviewsMore,
                    variant: AppButtonVariant.outline,
                    compact: true,
                    onPressed: _loadMore,
                  ),
              ],
            ),
    );
  }
}
