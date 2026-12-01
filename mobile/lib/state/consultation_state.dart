import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/consultation.dart';
import '../models/paged.dart';
import 'booking_state.dart';
import 'consultation_clock.dart';
import 'wallet_state.dart' show PagedListController, PagedListState;

// How often a ringing instant request is checked for the lawyer's answer,
// as on the web.
const instantPollInterval = Duration(seconds: 3);

final clientConsultationProvider = AsyncNotifierProvider.autoDispose
    .family<ClientConsultationController, ClientConsultationDetail, String>(
      ClientConsultationController.new,
    );

// One consultation of the signed-in client. While an instant request
// rings it reloads every [instantPollInterval] (the realtime nudge and push
// of Hùng's steps only make it sooner).
class ClientConsultationController
    extends AsyncNotifier<ClientConsultationDetail> {
  ClientConsultationController(this.slug);

  final String slug;

  @override
  Future<ClientConsultationDetail> build() async {
    // A failed check keeps polling while the last answer was still ringing.
    final ringing = state.value?.isWaitingInstant ?? false;
    try {
      final detail = await ref.watch(consultationServiceProvider).detail(slug);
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

  // Cancels the booking, or withdraws an instant request the lawyer hasn't
  // taken yet. Throws the backend's refusal (ApiException).
  Future<void> cancel({String reason = ''}) async {
    final updated = await ref
        .read(consultationServiceProvider)
        .cancel(slug, reason: reason);
    if (!ref.mounted) return;
    state = AsyncData(updated);
    ref.invalidate(clientConsultationsProvider);
  }

  // Gives up on a lawyer who has not turned up. Throws the backend's
  // refusal (ApiException).
  Future<void> cancelForAbsence() async {
    final updated = await ref
        .read(consultationServiceProvider)
        .cancelForAbsence(slug);
    if (!ref.mounted) return;
    state = AsyncData(updated);
    ref.invalidate(clientConsultationsProvider);
  }

  // Writes the client's review, or changes it. Throws the backend's
  // refusal; on success the page is read again (canReview, the lawyer's
  // average come from there).
  Future<void> saveReview({
    required int rating,
    required String comment,
    required bool isAnonymous,
  }) async {
    await ref
        .read(consultationServiceProvider)
        .saveReview(
          slug,
          rating: rating,
          comment: comment,
          isAnonymous: isAnonymous,
          isUpdate: state.value?.review != null,
        );
    if (ref.mounted) ref.invalidateSelf();
  }

  // Reports the lawyer, or (ReportCategory.disputeRefund) disputes the
  // consultation, which freezes the lawyer's earning. Throws the backend's
  // refusal; on success the page is read again (status, reports, canDispute).
  Future<void> report({
    required ReportCategory category,
    required String description,
  }) async {
    await ref
        .read(consultationServiceProvider)
        .report(slug, category: category, description: description);
    if (!ref.mounted) return;
    ref
      ..invalidateSelf()
      ..invalidate(clientConsultationsProvider);
  }
}

// The client's "Lịch hẹn" tab: what's coming (soonest first) or what's over
// (latest first), a page at a time.
final clientConsultationsProvider = NotifierProvider.autoDispose
    .family<
      ClientConsultationsController,
      PagedListState<ClientConsultation>,
      ClientConsultationTab
    >(ClientConsultationsController.new);

class ClientConsultationsController
    extends PagedListController<ClientConsultation>
    with ClockReloadList<ClientConsultation> {
  ClientConsultationsController(this.tab);

  final ClientConsultationTab tab;

  @override
  Future<Paged<ClientConsultation>> fetch(int page) =>
      ref.read(consultationServiceProvider).list(tab, page: page);
}
