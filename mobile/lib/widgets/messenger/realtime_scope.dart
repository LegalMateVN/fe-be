import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../state/push_state.dart';
import '../../state/realtime_state.dart';

// Keeps the device's realtime connection and push registration alive for
// the whole app (it
// belongs to the app, not a screen), and pauses polling while the app is
// in the background: coming back syncs at once.
class RealtimeScope extends ConsumerStatefulWidget {
  const RealtimeScope({super.key, required this.child});

  final Widget child;

  @override
  ConsumerState<RealtimeScope> createState() => _RealtimeScopeState();
}

class _RealtimeScopeState extends ConsumerState<RealtimeScope>
    with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final realtime = ref.read(realtimeProvider.notifier);
    if (state == AppLifecycleState.resumed) {
      realtime.resume();
    } else if (state == AppLifecycleState.paused ||
        state == AppLifecycleState.hidden) {
      realtime.pause();
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.watch(realtimeProvider);
    // This phone's push registration lives as long as the session.
    ref.watch(pushProvider);
    return widget.child;
  }
}
