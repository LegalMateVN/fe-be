import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/availability.dart';
import '../services/availability_service.dart';
import '../utils/open_hours.dart';
import 'auth_state.dart';

// Hoàng (mobile-app.md §11): the lawyer's open hours (step 8b).

final availabilityServiceProvider = Provider(
  (ref) => AvailabilityService(ref.watch(apiClientProvider)),
);

final myAvailabilityProvider =
    AsyncNotifierProvider.autoDispose<MyAvailabilityController, MyAvailability>(
      MyAvailabilityController.new,
    );

// The lawyer's open windows for the next scheduleHorizonDays. Every change
// shows the list the backend answers, or throws its refusal (ApiException)
// and leaves the list as it was.
class MyAvailabilityController extends AsyncNotifier<MyAvailability> {
  AvailabilityService get _service => ref.read(availabilityServiceProvider);

  @override
  Future<MyAvailability> build() =>
      ref.watch(availabilityServiceProvider).list();

  Future<void> _apply(Future<MyAvailability> change) async {
    final updated = await change;
    if (ref.mounted) state = AsyncData(updated);
  }

  // Opens [startMinutes, endMinutes) on each of `days` (local midnights).
  Future<void> add(Iterable<DateTime> days, int startMinutes, int endMinutes) =>
      _apply(_service.add(buildWindows(days, startMinutes, endMinutes)));

  Future<void> delete(int id) => _apply(_service.delete(id));

  // Takes back every booking inside the window, then removes it.
  Future<void> forceDelete(int id, {required String reason}) =>
      _apply(_service.forceDelete(id, reason: reason));
}
