import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/lawyer_service.dart';
import '../services/lawyer_service_api.dart';
import 'auth_state.dart';

// Hoàng (mobile-app.md §11): the lawyer's services (step 8b).

final lawyerServiceApiProvider = Provider(
  (ref) => LawyerServiceApi(ref.watch(apiClientProvider)),
);

// The new-lawyer fee while it runs (accountant-voucher.md § B8 L1), for the
// home screen's countdown card.
final myLawyerFeeProvider = FutureProvider.autoDispose<MyLawyerFee>(
  (ref) => ref.watch(lawyerServiceApiProvider).myFee(),
);

final myServicesProvider =
    AsyncNotifierProvider.autoDispose<MyServicesController, MyServices>(
      MyServicesController.new,
    );

// The lawyer's services and the rules they follow. Every change shows the
// list the backend answers, or throws its refusal (ApiException) and
// leaves the list as it was.
class MyServicesController extends AsyncNotifier<MyServices> {
  LawyerServiceApi get _api => ref.read(lawyerServiceApiProvider);

  @override
  Future<MyServices> build() => ref.watch(lawyerServiceApiProvider).list();

  Future<void> _apply(Future<MyServices> change) async {
    final updated = await change;
    if (ref.mounted) state = AsyncData(updated);
  }

  // Adds a service (id null) or edits one.
  Future<void> save(int? id, LawyerServiceInput input) =>
      _apply(id == null ? _api.create(input) : _api.update(id, input));

  Future<void> setActive(int id, bool isActive) =>
      _apply(_api.setActive(id, isActive));

  Future<void> delete(int id) => _apply(_api.delete(id));
}
