import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/consultation.dart';
import '../models/lawyer.dart';
import '../models/paged.dart';
import '../services/lawyer_area_service.dart';
import 'account_state.dart';
import 'auth_state.dart';
import 'consultation_clock.dart';
import 'consultation_state.dart' show instantPollInterval;
import 'earnings_state.dart';
import 'realtime_state.dart';
import 'wallet_state.dart' show PagedListController, PagedListState;

// Hoàng (mobile-app.md §11): the lawyer area's consultations (step 8a).

final lawyerAreaServiceProvider = Provider(
  (ref) => LawyerAreaService(ref.watch(apiClientProvider)),
);

// How often the lawyer area looks for instant requests, as the web's
// incoming-instant-request.tsx. A request only rings for
// instantResponseSeconds, so this has to be short; a realtime hint (the
// backend sends one with the request) makes it immediate on top.
const instantRequestPollInterval = Duration(seconds: 5);

// Whatever the lawyer just did changes the lists, the overview's to-dos,
// the ringing requests and the earnings.
void _lawyerConsultationsChanged(Ref ref) => ref
  ..invalidate(lawyerConsultationsProvider)
  ..invalidate(lawyerTodoProvider)
  ..invalidate(instantRequestsProvider)
  ..invalidate(earningsSummaryProvider)
  ..invalidate(earningsRowsProvider);

// ---------------------------------------------------------------------
// "Ready for an instant consultation"

final availableNowProvider =
    AsyncNotifierProvider.autoDispose<
      AvailableNowController,
      AvailabilityStatus
    >(AvailableNowController.new);

// The switch of the web's availability-toggle.tsx. Being online at all
// comes from the device's heartbeat (realtime_state.dart), so this only
// moves between online and available_now; a lawyer with no device
// connected is offline and the switch says so.
class AvailableNowController extends AsyncNotifier<AvailabilityStatus> {
  @override
  Future<AvailabilityStatus> build() {
    // Registering the device is what lifts the lawyer offline -> online:
    // read again once it has, or the switch could stay disabled.
    ref.watch(realtimeProvider.select((state) => state.session));
    return ref.watch(lawyerAreaServiceProvider).availability();
  }

  // Throws the backend's refusal (ApiException); the switch stays as it
  // was.
  Future<void> set(bool availableNow) async {
    final status = await ref
        .read(lawyerAreaServiceProvider)
        .setAvailableNow(availableNow);
    if (!ref.mounted) return;
    state = AsyncData(status);
    ref.invalidate(myLawyerOverviewProvider);
  }
}

// ---------------------------------------------------------------------
// The "Lịch hẹn" tab

final lawyerConsultationsProvider = NotifierProvider.autoDispose
    .family<
      LawyerConsultationsController,
      PagedListState<LawyerConsultation>,
      LawyerConsultationTab
    >(LawyerConsultationsController.new);

class LawyerConsultationsController
    extends PagedListController<LawyerConsultation>
    with ClockReloadList<LawyerConsultation> {
  LawyerConsultationsController(this.tab);

  final LawyerConsultationTab tab;

  @override
  Future<Paged<LawyerConsultation>> fetch(int page) =>
      ref.read(lawyerAreaServiceProvider).consultations(tab, page: page);
}

// Which filter the tab shows; the overview's to-dos pick one before
// switching to the tab.
final lawyerConsultationsTabProvider =
    NotifierProvider<LawyerConsultationsTabController, LawyerConsultationTab>(
      LawyerConsultationsTabController.new,
    );

class LawyerConsultationsTabController extends Notifier<LawyerConsultationTab> {
  @override
  LawyerConsultationTab build() => LawyerConsultationTab.requests;

  void select(LawyerConsultationTab tab) => state = tab;
}

// ---------------------------------------------------------------------
// One consultation

final lawyerConsultationProvider = AsyncNotifierProvider.autoDispose
    .family<LawyerConsultationController, LawyerConsultationDetail, String>(
      LawyerConsultationController.new,
    );

// One consultation of the signed-in lawyer and what they can do with it.
// Every action throws the backend's refusal (ApiException) and, on
// success, shows what the backend answered.
class LawyerConsultationController
    extends AsyncNotifier<LawyerConsultationDetail> {
  LawyerConsultationController(this.slug);

  final String slug;

  LawyerAreaService get _service => ref.read(lawyerAreaServiceProvider);

  @override
  Future<LawyerConsultationDetail> build() async {
    // A ringing instant request is checked again until it is answered or
    // runs out, as the client's page does.
    final ringing = state.value?.isWaitingInstant ?? false;
    try {
      final detail = await ref
          .watch(lawyerAreaServiceProvider)
          .consultation(slug);
      if (detail.isWaitingInstant) _pollSoon();
      reloadAtClockChange(detail, ref.invalidateSelf, ref.onDispose);
      return detail;
    } catch (_) {
      if (ringing) _pollSoon();
      rethrow;
    }
  }

  void _pollSoon() {
    final timer = Timer(instantPollInterval, ref.invalidateSelf);
    ref.onDispose(timer.cancel);
  }

  Future<void> _apply(Future<LawyerConsultationDetail> action) async {
    final updated = await action;
    if (!ref.mounted) return;
    state = AsyncData(updated);
    _lawyerConsultationsChanged(ref);
  }

  // It may have expired or changed meanwhile: a refused accept reads the
  // consultation again so the page shows what it is now.
  Future<void> accept() async {
    try {
      await _apply(_service.accept(slug));
    } catch (_) {
      if (ref.mounted) ref.invalidateSelf();
      rethrow;
    }
  }

  Future<void> reject({String reason = ''}) =>
      _apply(_service.reject(slug, reason: reason));

  Future<void> cancel({required String reason}) =>
      _apply(_service.cancel(slug, reason: reason));

  Future<void> submitOutcome({
    required String summary,
    required String legalBasis,
    required String recommendations,
  }) => _apply(
    _service.submitOutcome(
      slug,
      summary: summary,
      legalBasis: legalBasis,
      recommendations: recommendations,
    ),
  );
}

// ---------------------------------------------------------------------
// Incoming instant requests

final instantRequestsProvider =
    AsyncNotifierProvider.autoDispose<
      InstantRequestsController,
      List<LawyerConsultation>
    >(InstantRequestsController.new);

// The instant requests the lawyer can still answer, looked for every
// [instantRequestPollInterval] and whenever the realtime store says
// something changed (syncTick), so a ring that arrives over Agora shows
// at once. While the app is in the background it waits: coming back
// syncs.
class InstantRequestsController
    extends AsyncNotifier<List<LawyerConsultation>> {
  @override
  Future<List<LawyerConsultation>> build() async {
    ref.watch(syncTickProvider);
    final timer = Timer(instantRequestPollInterval, ref.invalidateSelf);
    ref.onDispose(timer.cancel);
    final lifecycle = WidgetsBinding.instance.lifecycleState;
    final inBackground =
        lifecycle == AppLifecycleState.paused ||
        lifecycle == AppLifecycleState.hidden;
    final previous = state.value ?? const [];
    if (inBackground) return previous;
    try {
      final page = await ref
          .watch(lawyerAreaServiceProvider)
          .consultations(
            LawyerConsultationTab.requests,
            mode: ConsultationMode.instant,
            limit: 5,
          );
      return [
        for (final item in page.items)
          if (item.canRespond) item,
      ];
    } catch (_) {
      // The next poll tries again; nothing to show for a failed one.
      return previous;
    }
  }

  // Accepting starts the consultation. Throws the backend's refusal and
  // then looks again (it may have run out meanwhile).
  Future<void> accept(String slug) =>
      _answer(slug, () => ref.read(lawyerAreaServiceProvider).accept(slug));

  // Turning it down refunds the client.
  Future<void> reject(String slug) =>
      _answer(slug, () => ref.read(lawyerAreaServiceProvider).reject(slug));

  Future<void> _answer(String slug, Future<void> Function() action) async {
    try {
      await action();
    } catch (_) {
      if (ref.mounted) ref.invalidateSelf();
      rethrow;
    }
    if (!ref.mounted) return;
    state = AsyncData([
      for (final item in state.value ?? const <LawyerConsultation>[])
        if (item.slug != slug) item,
    ]);
    ref
      ..invalidate(lawyerConsultationsProvider)
      ..invalidate(lawyerTodoProvider)
      ..invalidate(lawyerConsultationProvider(slug));
  }
}

// ---------------------------------------------------------------------
// The overview's to-dos

class LawyerTodo {
  const LawyerTodo({
    required this.requests,
    required this.upcoming,
    required this.inProgress,
    required this.awaitingOutcome,
    this.next,
  });

  // Requests waiting for an answer.
  final int requests;
  // Accepted, not started yet.
  final int upcoming;
  // Running now.
  final int inProgress;
  // Over, their room closed, waiting for the outcome that completes them.
  final int awaitingOutcome;
  // A running one first, else the soonest accepted one.
  final LawyerConsultation? next;

  bool get isEmpty =>
      requests == 0 && upcoming == 0 && inProgress == 0 && awaitingOutcome == 0;
}

final lawyerTodoProvider = FutureProvider.autoDispose<LawyerTodo>((ref) async {
  ref.watch(syncTickProvider);
  final service = ref.watch(lawyerAreaServiceProvider);
  final (requests, upcoming, inProgress, awaiting) = await (
    service.consultations(LawyerConsultationTab.requests, limit: 1),
    service.consultations(LawyerConsultationTab.upcoming, limit: 1),
    service.consultations(LawyerConsultationTab.inProgress, limit: 1),
    service.consultations(LawyerConsultationTab.awaitingSummary, limit: 1),
  ).wait;
  return LawyerTodo(
    requests: requests.total,
    upcoming: upcoming.total,
    inProgress: inProgress.total,
    awaitingOutcome: awaiting.total,
    next: inProgress.items.firstOrNull ?? upcoming.items.firstOrNull,
  );
});
