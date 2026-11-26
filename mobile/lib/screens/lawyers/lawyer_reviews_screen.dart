import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../models/review_filter.dart';
import '../../state/lawyer_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/lawyer_page/review_filters.dart';
import '../../widgets/lawyer_page/review_tile.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/layout/list_page_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/app_search_bar.dart';
import '../../widgets/ui/state_views.dart';

// All of a lawyer's reviews, as Shopee's "Đánh giá" page: the score, boxes
// to narrow to the ones with a comment or a number of stars (with their
// counts), the order, a search in the comments, and the list a page at a
// time as it scrolls. The web's profile has the same filters
// (LawyerReviewsSection).
class LawyerReviewsScreen extends ConsumerStatefulWidget {
  const LawyerReviewsScreen({super.key, required this.slug, this.rating});

  final String slug;
  // Opened from a bar of the profile's breakdown.
  final int? rating;

  @override
  ConsumerState<LawyerReviewsScreen> createState() =>
      _LawyerReviewsScreenState();
}

class _LawyerReviewsScreenState extends ConsumerState<LawyerReviewsScreen> {
  final _scroll = ScrollController();
  final _search = TextEditingController();
  Timer? _debounce;
  late var _filter = ReviewFilter(
    rating: widget.rating != null && widget.rating! >= 1 && widget.rating! <= 5
        ? widget.rating
        : null,
  );

  // The reviews last shown, kept on screen while another filter loads.
  List<LawyerReview> _shown = const [];

  ReviewsKey get _key => (slug: widget.slug, filter: _filter);

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.extentAfter < 300) {
        ref.read(lawyerReviewsProvider(_key).notifier).loadMore();
      }
    });
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _scroll.dispose();
    _search.dispose();
    super.dispose();
  }

  void _setFilter(ReviewFilter filter) {
    if (filter == _filter) return;
    setState(() => _filter = filter);
    // Only the list below the pinned filters goes back to its top.
    if (_scroll.hasClients) _scroll.jumpTo(0);
  }

  // Asks the server once typing pauses, as the other search boxes.
  void _searchChanged(String text) {
    _debounce?.cancel();
    _debounce = Timer(
      const Duration(milliseconds: 400),
      () => _setFilter(_filter.copyWith(query: text.trim())),
    );
  }

  void _clearFilters() {
    _debounce?.cancel();
    _search.clear();
    _setFilter(ReviewFilter(sort: _filter.sort));
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final lawyer = ref.watch(lawyerProfileProvider(widget.slug));
    return DetailScaffold(
      title: l10n.reviewsPageTitle,
      body: lawyer.when(
        loading: () => const LoadingView(),
        error: (error, _) => ErrorState(
          error: error,
          onRetry: () => ref.invalidate(lawyerProfileProvider(widget.slug)),
        ),
        data: (lawyer) {
          final list = ref.watch(lawyerReviewsProvider(_key));
          final controller = ref.read(lawyerReviewsProvider(_key).notifier);
          // While a new filter's first page loads, the previous reviews stay
          // (dimmed, a bar on top) instead of the list collapsing to a
          // spinner and back.
          final switching = list.loading && list.items.isEmpty;
          if (!switching) _shown = list.items;
          final items = switching ? _shown : list.items;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Pinned, as Shopee's: only the reviews below scroll and
              // reload when a filter changes.
              Padding(
                padding: const EdgeInsets.fromLTRB(
                  Space.page,
                  Space.sm,
                  Space.page,
                  Space.xs,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    ReviewFilterBoxes(
                      lawyer: lawyer,
                      filter: _filter,
                      onChanged: _setFilter,
                    ),
                    const SizedBox(height: Space.sm),
                    AppSearchBar(
                      fieldKey: const Key('reviews.search'),
                      controller: _search,
                      hint: l10n.reviewsSearchHint,
                      onChanged: _searchChanged,
                      onSubmitted: (text) {
                        _debounce?.cancel();
                        _setFilter(_filter.copyWith(query: text.trim()));
                      },
                    ),
                    const SizedBox(height: Space.sm),
                    ReviewSortChips(filter: _filter, onChanged: _setFilter),
                  ],
                ),
              ),
              SizedBox(
                height: 2,
                child: switching && items.isNotEmpty
                    ? const LinearProgressIndicator(minHeight: 2)
                    : null,
              ),
              Expanded(
                child: RefreshIndicator(
                  onRefresh: () async {
                    ref.invalidate(lawyerProfileProvider(widget.slug));
                    await controller.refresh();
                  },
                  child: ListView(
                    key: const Key('reviews.list'),
                    controller: _scroll,
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: listPadding(context, top: Space.xs),
                    children: [
                      ReviewScoreBox(lawyer: lawyer),
                      const SizedBox(height: Space.sm),
                      Opacity(
                        opacity: switching ? 0.5 : 1,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            for (final review in items)
                              ReviewTile(review: review),
                          ],
                        ),
                      ),
                      if (list.items.isEmpty && list.error != null)
                        ErrorState(
                          error: list.error,
                          onRetry: controller.refresh,
                          compact: true,
                        )
                      else if (list.loading && items.isEmpty ||
                          list.loading && !switching)
                        const LoadingView(compact: true)
                      else if (!switching && list.items.isEmpty)
                        EmptyState(
                          compact: true,
                          icon: Icons.rate_review_outlined,
                          title: _filter.isNarrowed
                              ? l10n.reviewsNoMatchTitle
                              : l10n.reviewsEmptyTitle,
                          message: _filter.isNarrowed
                              ? l10n.reviewsNoMatchBody
                              : l10n.reviewsEmpty,
                          action: _filter.isNarrowed
                              ? AppButton(
                                  key: const Key('reviews.clear'),
                                  label: l10n.clearFilters,
                                  variant: AppButtonVariant.outline,
                                  compact: true,
                                  expand: false,
                                  onPressed: _clearFilters,
                                )
                              : null,
                        ),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
