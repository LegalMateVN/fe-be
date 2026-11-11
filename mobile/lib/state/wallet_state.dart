import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';

import '../models/paged.dart';
import '../models/topup.dart';
import '../models/wallet.dart';
import '../models/withdrawal.dart';
import '../services/core/api_exception.dart';
import '../services/payment_browser.dart';
import '../services/topup_service.dart';
import '../services/wallet_service.dart';
import '../services/withdrawal_service.dart';
import 'account_state.dart';
import 'auth_state.dart';

// Hùng (mobile-app.md §11): the wallet, top-ups and withdrawals (step 5).
// The balances stay walletSummaryProvider (account_state.dart), read by the
// home and booking screens too; whatever moves money here refreshes it.

final walletServiceProvider = Provider(
  (ref) => WalletService(ref.watch(apiClientProvider)),
);

final topupServiceProvider = Provider(
  (ref) => TopupService(ref.watch(apiClientProvider)),
);

final withdrawalServiceProvider = Provider(
  (ref) => WithdrawalService(ref.watch(apiClientProvider)),
);

final paymentBrowserProvider = Provider<PaymentBrowser>(
  (ref) => DevicePaymentBrowser(),
);

// How often the result screen asks about a pending top-up, and for how
// long (the web's 3 s × 20); tests shorten it.
final topupPollIntervalProvider = Provider((ref) => const Duration(seconds: 3));

// A list read a page at a time, newest first.
class PagedListState<T> {
  const PagedListState({
    this.items = const [],
    this.page = 0,
    this.hasMore = true,
    this.loading = false,
    this.error,
  });

  final List<T> items;
  final int page;
  final bool hasMore;
  final bool loading;
  final ApiException? error;

  PagedListState<T> copyWith({
    List<T>? items,
    int? page,
    bool? hasMore,
    bool? loading,
    ApiException? error,
  }) => PagedListState(
    items: items ?? this.items,
    page: page ?? this.page,
    hasMore: hasMore ?? this.hasMore,
    loading: loading ?? this.loading,
    error: error,
  );
}

abstract class PagedListController<T> extends Notifier<PagedListState<T>> {
  Future<Paged<T>> fetch(int page);

  @override
  PagedListState<T> build() {
    Future.microtask(loadMore);
    return PagedListState<T>(loading: true);
  }

  Future<void> refresh() async {
    state = PagedListState<T>(loading: true);
    await loadMore(force: true);
  }

  Future<void> loadMore({bool force = false}) async {
    if (!force && (!state.hasMore || (state.loading && state.page > 0))) return;
    state = state.copyWith(loading: true);
    try {
      final next = await fetch(state.page + 1);
      state = PagedListState<T>(
        items: [...state.items, ...next.items],
        page: next.page,
        hasMore: next.hasMore,
      );
    } on ApiException catch (error) {
      state = state.copyWith(loading: false, error: error);
    }
  }
}

final walletTransactionsProvider =
    NotifierProvider.autoDispose<
      WalletTransactionsController,
      PagedListState<WalletTransaction>
    >(WalletTransactionsController.new);

class WalletTransactionsController
    extends PagedListController<WalletTransaction> {
  @override
  Future<Paged<WalletTransaction>> fetch(int page) =>
      ref.read(walletServiceProvider).transactions(page: page);
}

// ---------------------------------------------------------------------
// Top-ups

final topupOptionsProvider = FutureProvider.autoDispose<TopupOptions>(
  (ref) => ref.watch(topupServiceProvider).options(),
);

// The last five orders, under the form; the first pending one with a link
// becomes the "finish or cancel" banner.
final recentTopupsProvider = FutureProvider.autoDispose<List<TopupOrder>>(
  (ref) => ref.watch(topupServiceProvider).recent(),
);

// What the gateway put on the way back about this attempt, as the web's
// result page reads it: MoMo's resultCode (0 = paid), PayOS's cancel=true.
// A display hint only; the order's status always comes from the backend.
bool gatewaySaysNotPaid(Map<String, String> query) {
  final momo = query['resultCode'];
  return (momo != null && momo != '0') || query['cancel'] == 'true';
}

class TopupResultState {
  const TopupResultState({
    this.order,
    this.error,
    this.polling = true,
    this.attemptFailed = false,
  });

  final TopupOrder? order;
  final ApiException? error;
  final bool polling;
  // The gateway said this attempt didn't pay; the link may still be open.
  final bool attemptFailed;

  TopupResultState copyWith({
    TopupOrder? order,
    ApiException? error,
    bool? polling,
    bool? attemptFailed,
  }) => TopupResultState(
    order: order ?? this.order,
    error: error,
    polling: polling ?? this.polling,
    attemptFailed: attemptFailed ?? this.attemptFailed,
  );
}

// One order, and whether the gateway already said the attempt that led
// here didn't pay (the return URL's query, gatewaySaysNotPaid).
typedef TopupResultArgs = ({int orderCode, bool attemptFailed});

final topupResultProvider = NotifierProvider.autoDispose
    .family<TopupResultController, TopupResultState, TopupResultArgs>(
      TopupResultController.new,
    );

// One order on the result screen: asks the backend (which asks the
// gateway) until it is no longer pending, 20 times at most (3 after the
// gateway already said no), then leaves a "check again" button.
class TopupResultController extends Notifier<TopupResultState> {
  TopupResultController(this.args);

  final TopupResultArgs args;

  int get orderCode => args.orderCode;

  static const maxPolls = 20;
  static const maxPollsAfterFailedAttempt = 3;

  Timer? _timer;
  int _polls = 0;

  TopupService get _service => ref.read(topupServiceProvider);

  @override
  TopupResultState build() {
    ref.onDispose(() => _timer?.cancel());
    Future.microtask(_tick);
    return TopupResultState(attemptFailed: args.attemptFailed);
  }

  // Back from the gateway's page (the return URL's query, or null when the
  // browser was closed): check again from the start.
  void gatewayReturned(Map<String, String>? query) {
    state = state.copyWith(
      attemptFailed: query != null && gatewaySaysNotPaid(query),
      polling: true,
    );
    _restart();
  }

  void refresh() {
    state = state.copyWith(polling: true);
    _restart();
  }

  // Gives up on the order. Comes back paid if the money already arrived.
  Future<void> cancel() async {
    _timer?.cancel();
    final order = await _service.cancel(orderCode);
    state = state.copyWith(order: order, polling: false);
    _settled(order);
  }

  void _restart() {
    _timer?.cancel();
    _polls = 0;
    _tick();
  }

  Future<void> _tick() async {
    TopupOrder? order;
    try {
      order = await _service.get(orderCode);
      if (!ref.mounted) return;
      state = state.copyWith(order: order);
    } on ApiException catch (error) {
      if (!ref.mounted) return;
      state = state.copyWith(error: error);
    }
    _polls++;
    final limit = state.attemptFailed ? maxPollsAfterFailedAttempt : maxPolls;
    if (order?.status == TopupStatus.pending && _polls < limit) {
      _timer = Timer(ref.read(topupPollIntervalProvider), _tick);
    } else {
      state = state.copyWith(polling: false);
      if (order != null) _settled(order);
    }
  }

  void _settled(TopupOrder order) {
    ref.invalidate(recentTopupsProvider);
    if (order.status == TopupStatus.paid) {
      ref.invalidate(walletSummaryProvider);
      ref.invalidate(walletTransactionsProvider);
    }
  }
}

// ---------------------------------------------------------------------
// Withdrawals

final bankAccountsProvider = FutureProvider.autoDispose<List<BankAccount>>(
  (ref) => ref.watch(withdrawalServiceProvider).bankAccounts(),
);

final withdrawalOptionsProvider = FutureProvider.autoDispose<WithdrawalOptions>(
  (ref) => ref.watch(withdrawalServiceProvider).options(),
);

final withdrawalsProvider =
    NotifierProvider.autoDispose<
      WithdrawalsController,
      PagedListState<Withdrawal>
    >(WithdrawalsController.new);

class WithdrawalsController extends PagedListController<Withdrawal> {
  @override
  Future<Paged<Withdrawal>> fetch(int page) =>
      ref.read(withdrawalServiceProvider).withdrawals(page: page);

  Future<void> cancel(Withdrawal withdrawal) async {
    await ref.read(withdrawalServiceProvider).cancel(withdrawal.id);
    for (final provider in withdrawalMovedProviders) {
      if (provider != withdrawalsProvider) ref.invalidate(provider);
    }
    ref.invalidateSelf();
  }
}

// What a withdrawal asked for or cancelled changes: the balances, the
// limits, the ledger and the list. Invalidate each of them.
final List<ProviderOrFamily> withdrawalMovedProviders = [
  walletSummaryProvider,
  withdrawalOptionsProvider,
  walletTransactionsProvider,
  withdrawalsProvider,
];
