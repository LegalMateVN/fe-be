import 'dart:async';

import '../models/consultation.dart';
import 'wallet_state.dart' show PagedListController, PagedListState;

// The backend moves a consultation on by the clock alone (its scheduler
// runs every minute, phase2-data-model.md §4): a request expires at
// respondBy, a booking starts at startAt, the room closes a few minutes
// after endAt. No realtime event says so, so a list or page that is left
// open reloads itself at the next of these moments instead of showing the
// old status until the user switches tabs.

// The scheduler runs at the start of each minute; reload a little after.
const clockReloadDelay = Duration(seconds: 5);

// Past a moment the status should already have moved: look again every
// minute (the room closes roomGraceMinutes after endAt, a number the app
// doesn't have), but not forever.
const clockRecheckInterval = Duration(minutes: 1);
const clockRecheckWindow = Duration(hours: 1);

// When one of [items] next changes status by the clock, or null when none
// will.
DateTime? nextClockChange(Iterable<ConsultationBase> items, DateTime now) {
  DateTime? next;
  for (final item in items) {
    final at = _nextFor(item, now);
    if (at != null && (next == null || at.isBefore(next))) next = at;
  }
  return next?.add(clockReloadDelay);
}

DateTime? _nextFor(ConsultationBase item, DateTime now) {
  final DateTime moment;
  switch (item.status) {
    case ConsultationStatus.requested:
      moment = item.respondBy;
    case ConsultationStatus.confirmed:
      moment = item.startAt;
    case ConsultationStatus.inProgress:
      moment = item.endAt;
    default:
      return null;
  }
  if (moment.isAfter(now)) return moment;
  if (now.difference(moment) > clockRecheckWindow) return null;
  return now.add(clockRecheckInterval);
}

// A paged list of consultations that reloads itself when a shown row's
// status is due to change (nextClockChange).
mixin ClockReloadList<T extends ConsultationBase> on PagedListController<T> {
  Timer? _clock;

  @override
  PagedListState<T> build() {
    ref.onDispose(() => _clock?.cancel());
    return super.build();
  }

  @override
  Future<void> loadMore({bool force = false}) async {
    await super.loadMore(force: force);
    if (!ref.mounted) return;
    _clock?.cancel();
    final now = DateTime.now();
    final at = nextClockChange(state.items, now);
    if (at == null) return;
    _clock = Timer(at.difference(now), () {
      if (ref.mounted) refresh();
    });
  }
}

// For a page of one consultation (an AsyncNotifier's build): reloads it
// through [reload] when its status is due to change.
void reloadAtClockChange(
  ConsultationBase consultation,
  void Function() reload,
  void Function(void Function()) onDispose,
) {
  final now = DateTime.now();
  final at = nextClockChange([consultation], now);
  if (at == null) return;
  final timer = Timer(at.difference(now), reload);
  onDispose(timer.cancel);
}
