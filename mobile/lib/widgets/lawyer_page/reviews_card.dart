import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../models/review_filter.dart';
import '../../router/routes.dart';
import '../../state/lawyer_state.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';
import '../ui/state_views.dart';
import '../ui/titled_card.dart';
import 'rating_summary.dart';
import 'review_tile.dart';

// How many reviews the profile shows before "Xem tất cả".
const _preview = 3;

// The profile's reviews section, as Shopee's product page: the score and
// the bars per star (a bar opens the reviews of that many stars), the
// newest few, and "Xem tất cả" to the reviews page with its filters
// (LawyerReviewsScreen).
class ReviewsCard extends ConsumerWidget {
  const ReviewsCard({super.key, required this.lawyer});

  final LawyerProfile lawyer;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    if (lawyer.reviewCount == 0) {
      return TitledCard(
        title: l10n.reviewsTitle,
        child: EmptyState(
          compact: true,
          icon: Icons.rate_review_outlined,
          title: l10n.reviewsEmptyTitle,
          message: l10n.reviewsEmpty,
        ),
      );
    }
    // The reviews page's first list (newest, nothing narrowed): opening
    // it while this card is on screen shows them at once.
    final key = (slug: lawyer.slug, filter: const ReviewFilter());
    final list = ref.watch(lawyerReviewsProvider(key));
    return TitledCard(
      title: l10n.reviewsTitle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          RatingSummary(
            lawyer: lawyer,
            onStarTap: (star) =>
                context.push(Routes.lawyerReviews(lawyer.slug, rating: star)),
          ),
          const SizedBox(height: Space.md),
          for (final review in list.items.take(_preview))
            ReviewTile(review: review),
          if (list.items.isEmpty && list.error != null)
            ErrorState(
              error: list.error,
              onRetry: ref.read(lawyerReviewsProvider(key).notifier).refresh,
              compact: true,
            )
          else if (list.items.isEmpty && list.loading)
            const LoadingView(compact: true),
          const SizedBox(height: Space.xs),
          AppButton(
            key: const Key('profile.allReviews'),
            label: l10n.reviewsSeeAll(lawyer.reviewCount),
            icon: Icons.chevron_right_rounded,
            variant: AppButtonVariant.outline,
            compact: true,
            onPressed: () => context.push(Routes.lawyerReviews(lawyer.slug)),
          ),
        ],
      ),
    );
  }
}
