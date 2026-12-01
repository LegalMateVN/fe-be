import 'dart:async';

import 'package:flutter/widgets.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/call.dart';

// "m:ss" since `from`.
String callElapsed(DateTime from, DateTime now) {
  final seconds = now.difference(from).inSeconds.clamp(0, 1 << 31);
  return '${seconds ~/ 60}:${(seconds % 60).toString().padLeft(2, '0')}';
}

// "m:ss" (or "h:mm:ss") until `until`, never below zero: what is left of
// the consultation the call eats into.
String callTimeLeft(DateTime until, DateTime now) {
  final seconds = until.difference(now).inSeconds.clamp(0, 1 << 31);
  final h = seconds ~/ 3600;
  final m = (seconds % 3600) ~/ 60;
  final s = (seconds % 60).toString().padLeft(2, '0');
  return h > 0 ? '$h:${m.toString().padLeft(2, '0')}:$s' : '$m:$s';
}

// The last minutes of a consultation, when the time left is shown as a
// warning.
const callTimeRunningOut = Duration(minutes: 5);

// What a call is doing, in words: ringing out, ringing in, talking (with
// the clock), or connecting.
String callStatusText(
  AppLocalizations l10n,
  ActiveCall? call, {
  required String partyName,
  required bool joined,
  required DateTime now,
}) {
  if (call != null && call.ringing) {
    return call.mine ? l10n.callCalling : l10n.callIncoming(partyName);
  }
  final answeredAt = call?.answeredAt;
  if (answeredAt != null) {
    return '${l10n.callInCall} · ${callElapsed(answeredAt, now)}';
  }
  return joined ? l10n.callInCall : l10n.callConnecting;
}

// Rebuilds once a second while `active`, for the ringing and in-call
// clocks: the only thing on a call that changes by itself.
class CallTicker extends StatefulWidget {
  const CallTicker({super.key, required this.active, required this.builder});

  final bool active;
  final Widget Function(BuildContext context, DateTime now) builder;

  @override
  State<CallTicker> createState() => _CallTickerState();
}

class _CallTickerState extends State<CallTicker> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _sync();
  }

  @override
  void didUpdateWidget(CallTicker oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.active != widget.active) _sync();
  }

  void _sync() {
    _timer?.cancel();
    _timer = widget.active
        ? Timer.periodic(const Duration(seconds: 1), (_) => setState(() {}))
        : null;
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.builder(context, DateTime.now());
}
