import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/paged.dart';
import '../models/voucher.dart';
import '../services/voucher_service.dart';
import 'auth_state.dart';
import 'wallet_state.dart' show PagedListController, PagedListState;

// Hoàng: the client's voucher wallet (accountant-voucher.md § B7, V2).

final voucherServiceProvider = Provider(
  (ref) => VoucherService(ref.watch(apiClientProvider)),
);

// One list per tab.
final myVouchersProvider = NotifierProvider.autoDispose
    .family<MyVouchersController, PagedListState<MyVoucher>, UserVoucherStatus>(
      MyVouchersController.new,
    );

class MyVouchersController extends PagedListController<MyVoucher> {
  MyVouchersController(this.status);

  final UserVoucherStatus status;

  @override
  Future<Paged<MyVoucher>> fetch(int page) =>
      ref.read(voucherServiceProvider).mine(status: status, page: page);
}

// The booking step's vouchers for one service hired one way (V3).
final voucherOptionsProvider = FutureProvider.autoDispose
    .family<List<VoucherOption>, ({int serviceId, bool instant})>(
      (ref, key) => ref
          .watch(voucherServiceProvider)
          .options(serviceId: key.serviceId, instant: key.instant),
    );
