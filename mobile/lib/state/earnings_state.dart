import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/earnings.dart';
import '../models/paged.dart';
import '../services/earnings_service.dart';
import 'auth_state.dart';
import 'wallet_state.dart' show PagedListController, PagedListState;

// Hoàng (mobile-app.md §11): the lawyer's earnings (overview in step 8a,
// the tab in step 8d).

final earningsServiceProvider = Provider(
  (ref) => EarningsService(ref.watch(apiClientProvider)),
);

final earningsSummaryProvider = FutureProvider.autoDispose<EarningsSummary>(
  (ref) => ref.watch(earningsServiceProvider).summary(),
);

// The Earnings tab's list, one per filter.
final earningsRowsProvider = NotifierProvider.autoDispose
    .family<EarningsRowsController, PagedListState<EarningsRow>, EarningsTab>(
      EarningsRowsController.new,
    );

class EarningsRowsController extends PagedListController<EarningsRow> {
  EarningsRowsController(this.tab);

  final EarningsTab tab;

  @override
  Future<Paged<EarningsRow>> fetch(int page) =>
      ref.read(earningsServiceProvider).rows(status: tab.status, page: page);
}

// Which filter the tab shows; kept while the lawyer moves between tabs.
final earningsTabProvider =
    NotifierProvider<EarningsTabController, EarningsTab>(
      EarningsTabController.new,
    );

class EarningsTabController extends Notifier<EarningsTab> {
  @override
  EarningsTab build() => EarningsTab.all;

  void select(EarningsTab tab) => state = tab;
}
