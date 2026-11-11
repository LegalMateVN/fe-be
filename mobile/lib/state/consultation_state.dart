import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/consultation.dart';
import 'booking_state.dart';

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
    if (ref.mounted) state = AsyncData(updated);
  }
}
