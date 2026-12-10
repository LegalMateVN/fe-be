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
