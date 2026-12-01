import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../models/consultation.dart';
import '../../router/routes.dart';
import '../../state/lawyer_area_state.dart';
import 'instant_request_dialog.dart';

// Wraps every tab of the lawyer area (LawyerShell) so an incoming instant
// consultation request shows its dialog on any screen, pushed pages
// included, like the web's incoming-instant-request.tsx. The requests come
// from instantRequestsProvider (polling, sooner on a realtime hint).
// Accepting opens the consultation; "later" keeps it answerable from the
// bookings tab without asking again.
class InstantRequestListener extends ConsumerStatefulWidget {
  const InstantRequestListener({super.key, required this.child});

  final Widget child;

  @override
  ConsumerState<InstantRequestListener> createState() =>
      _InstantRequestListenerState();
}

class _InstantRequestListenerState
    extends ConsumerState<InstantRequestListener> {
  // Closed with "later": not shown again.
  final _dismissed = <String>{};
  // Rung once each, so polling the same request again stays quiet.
  final _rung = <String>{};
  String? _open;

  @override
  void initState() {
    super.initState();
    ref.listenManual(
      instantRequestsProvider,
      (_, next) => _maybeOpen(next.value),
      fireImmediately: true,
    );
  }

  void _maybeOpen(List<LawyerConsultation>? requests) {
    if (_open != null || requests == null || !mounted) return;
    final request = requests
        .where((item) => !_dismissed.contains(item.slug))
        .firstOrNull;
    if (request == null) return;
    // Taken now so a second notification can't open it twice; shown once
    // the current build (if any) is over.
    _open = request.slug;
    Future.microtask(() => _show(request));
  }

  Future<void> _show(LawyerConsultation request) async {
    if (!mounted) {
      _open = null;
      return;
    }
    if (_rung.add(request.slug)) unawaited(_ring());
    final router = GoRouter.of(context);
    final answer = await showDialog<InstantRequestAnswer>(
      context: context,
      useRootNavigator: true,
      builder: (_) => InstantRequestDialog(request: request),
    );
    _open = null;
    if (!mounted) return;
    switch (answer) {
      case InstantRequestAnswer.accepted:
        unawaited(router.push(Routes.lawyerConsultation(request.slug)));
      case InstantRequestAnswer.rejected || InstantRequestAnswer.gone:
        break;
      // "Later", or tapped outside.
      case InstantRequestAnswer.later || null:
        _dismissed.add(request.slug);
    }
    _maybeOpen(ref.read(instantRequestsProvider).value);
  }

  // The app has no sound of its own (the web synthesises two beeps): the
  // phone's alert and two buzzes. Push notifications ring when the app is
  // closed (step 9).
  Future<void> _ring() async {
    try {
      await SystemSound.play(SystemSoundType.alert);
      await HapticFeedback.vibrate();
      await Future<void>.delayed(const Duration(milliseconds: 300));
      await HapticFeedback.vibrate();
    } catch (_) {
      // A refused sound changes nothing: the dialog and its countdown show.
    }
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
