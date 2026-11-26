import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../state/call_state.dart';

// Tells the call when the app leaves the screen (home, another app, the
// lock button) and when it comes back: the camera pauses and, on iPhone,
// the other side's picture carries on in the system's floating window.
// Around whatever shows the call: its screen, or its small window.
class CallLifecycle extends ConsumerStatefulWidget {
  const CallLifecycle({super.key, required this.args, required this.child});

  final CallArgs args;
  final Widget child;

  @override
  ConsumerState<CallLifecycle> createState() => _CallLifecycleState();
}

class _CallLifecycleState extends ConsumerState<CallLifecycle> {
  late final AppLifecycleListener _lifecycle;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onStateChange: _onChange);
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    super.dispose();
  }

  void _onChange(AppLifecycleState lifecycle) {
    final controller = ref.read(callProvider(widget.args).notifier);
    switch (lifecycle) {
      case AppLifecycleState.hidden:
      case AppLifecycleState.paused:
        unawaited(controller.setBackground(true));
      case AppLifecycleState.resumed:
        unawaited(controller.setBackground(false));
      case AppLifecycleState.inactive:
      case AppLifecycleState.detached:
        break;
    }
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
