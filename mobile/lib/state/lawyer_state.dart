import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/lawyer.dart';
import '../models/lawyer_query.dart';
import '../models/paged.dart';
import '../models/practice_area.dart';
import '../models/review_filter.dart';
import '../services/core/api_exception.dart';
import '../services/lawyer_directory_service.dart';
import 'auth_state.dart';
import 'wallet_state.dart' show PagedListController, PagedListState;

final lawyerDirectoryServiceProvider = Provider(
  (ref) => LawyerDirectoryService(ref.watch(apiClientProvider)),
);

// Rarely changes: loaded once per app run, retried after an error.
final practiceAreasProvider = FutureProvider<List<PracticeArea>>(
  (ref) => ref.watch(lawyerDirectoryServiceProvider).practiceAreas(),
);

final provincesProvider = FutureProvider<List<Province>>(
  (ref) => ref.watch(lawyerDirectoryServiceProvider).provinces(),
);

// The home page's best-rated lawyers, of one area (slug) or all. Always
// fetched fresh; TopLawyersSection shows the last list it had for the area
// meanwhile.
final topLawyersProvider = FutureProvider.autoDispose
    .family<List<LawyerSummary>, String?>((ref, area) async {
      final page = await ref
          .watch(lawyerDirectoryServiceProvider)
          .search(LawyerQuery(practiceArea: area), limit: 6);
      return page.items;
    });

final lawyerProfileProvider = FutureProvider.autoDispose
    .family<LawyerProfile, String>(
      (ref, slug) => ref.watch(lawyerDirectoryServiceProvider).profile(slug),
    );

typedef ReviewsKey = ({String slug, ReviewFilter filter});

// A lawyer's public reviews as the reviews page filters them, a page at a
// time as it scrolls. A new filter is a new list.
final lawyerReviewsProvider = NotifierProvider.autoDispose
    .family<LawyerReviewsController, PagedListState<LawyerReview>, ReviewsKey>(
      LawyerReviewsController.new,
    );

class LawyerReviewsController extends PagedListController<LawyerReview> {
  LawyerReviewsController(this.key);

  final ReviewsKey key;

  static const pageSize = 10;

  @override
  Future<Paged<LawyerReview>> fetch(int page) => ref
      .read(lawyerDirectoryServiceProvider)
      .reviews(key.slug, page: page, limit: pageSize, filter: key.filter);
}

class LawyerSearchState {
  const LawyerSearchState({
    this.query = const LawyerQuery(),
    this.items = const [],
    this.total = 0,
    this.page = 0,
    this.hasMore = false,
    this.loading = false,
    this.loadingMore = false,
    this.error,
  });

  final LawyerQuery query;
  final List<LawyerSummary> items;
  final int total;
  final int page;
  final bool hasMore;
  // The first page of the current query.
  final bool loading;
  final bool loadingMore;
  final ApiException? error;

  LawyerSearchState copyWith({
    LawyerQuery? query,
    List<LawyerSummary>? items,
    int? total,
    int? page,
    bool? hasMore,
    bool? loading,
    bool? loadingMore,
    ApiException? Function()? error,
  }) => LawyerSearchState(
    query: query ?? this.query,
    items: items ?? this.items,
    total: total ?? this.total,
    page: page ?? this.page,
    hasMore: hasMore ?? this.hasMore,
    loading: loading ?? this.loading,
    loadingMore: loadingMore ?? this.loadingMore,
    error: error != null ? error() : this.error,
  );
}

final lawyerSearchProvider =
    NotifierProvider<LawyerSearchController, LawyerSearchState>(
      LawyerSearchController.new,
    );

// The "Lawyers" tab, as the web's /lawyers page: one query, pages loaded as
// the list scrolls. A newer query wins over an older answer still on its
// way.
class LawyerSearchController extends Notifier<LawyerSearchState> {
  static const pageSize = 12;

  int _generation = 0;

  @override
  LawyerSearchState build() {
    // Unless another screen opened the tab on its own search first.
    Future.microtask(() {
      if (_generation == 0) search(const LawyerQuery());
    });
    return const LawyerSearchState(loading: true);
  }

  LawyerDirectoryService get _service =>
      ref.read(lawyerDirectoryServiceProvider);

  Future<void> search(LawyerQuery query) async {
    final generation = ++_generation;
    state = LawyerSearchState(query: query, loading: true);
    try {
      final page = await _service.search(query, limit: pageSize);
      if (generation != _generation) return;
      state = state.copyWith(
        items: page.items,
        total: page.total,
        page: page.page,
        hasMore: page.hasMore,
        loading: false,
      );
    } on ApiException catch (error) {
      if (generation != _generation) return;
      state = state.copyWith(loading: false, error: () => error);
    }
  }

  Future<void> refresh() => search(state.query);

  Future<void> loadMore() async {
    if (state.loading || state.loadingMore || !state.hasMore) return;
    final generation = _generation;
    state = state.copyWith(loadingMore: true, error: () => null);
    try {
      final page = await _service.search(
        state.query,
        page: state.page + 1,
        limit: pageSize,
      );
      if (generation != _generation) return;
      state = state.copyWith(
        items: [...state.items, ...page.items],
        total: page.total,
        page: page.page,
        hasMore: page.hasMore,
        loadingMore: false,
      );
    } on ApiException catch (error) {
      if (generation != _generation) return;
      state = state.copyWith(loadingMore: false, error: () => error);
    }
  }
}
