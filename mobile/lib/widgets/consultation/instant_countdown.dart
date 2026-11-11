import 'dart:async';

import 'package:flutter/material.dart';

// Time left until an instant request's respondBy, as "m:ss", ticking every
// second. Shows `whenOver` once it has run out: the backend expires the
// request a few seconds later and the page's polling picks that up.
class InstantCountdown extends StatefulWidget {
  const InstantCountdown({
    super.key,
    required this.respondBy,
    required this.whenOver,
    this.style,
  });

  final DateTime respondBy;
  final String whenOver;
  final TextStyle? style;

  @override
  State<InstantCountdown> createState() => _InstantCountdownState();
}

class _InstantCountdownState extends State<InstantCountdown> {
  late final Timer _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => setState(() {}));
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final left = widget.respondBy.difference(DateTime.now());
    final seconds = (left.inMilliseconds / 1000).ceil();
    if (seconds <= 0) return Text(widget.whenOver, style: widget.style);
    return Text(
      '${seconds ~/ 60}:${'${seconds % 60}'.padLeft(2, '0')}',
      key: const Key('consultation.countdown'),
      style: widget.style?.copyWith(
        fontWeight: FontWeight.w700,
        fontFeatures: const [FontFeature.tabularFigures()],
      ),
    );
  }
}
