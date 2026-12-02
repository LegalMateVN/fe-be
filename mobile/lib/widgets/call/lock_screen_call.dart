import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../router/app_router.dart';
import '../../router/routes.dart';
import '../../state/call_state.dart';

// A locked phone shows the app over its lock screen only while a call
// needs it, as a phone call does: ringing (the ringer is up) or going on
// (its screen is open). MainActivity.kt turns that on when the incoming
// call's notification opens the app, so a dark, locked phone lights up on
// the ringer; this keeps it in step and turns it off as soon as neither
// is on screen — hung up, declined, "later", shrunk — and the lock screen
// covers the app again. Mounted once around the router.
class LockScreenCall extends ConsumerStatefulWidget {
  const LockScreenCall({super.key, required this.child});

  final Widget child;

  @override
  ConsumerState<LockScreenCall> createState() => _LockScreenCallState();
}

class _LockScreenCallState extends ConsumerState<LockScreenCall> {
  GoRouter? _router;
  // What the phone was last told; null until the first answer.
  bool? _shown;

  @override
  void initState() {
    super.initState();
    // After the first frame, as the other overlays: reading the router
    // while this subtree is first built would rebuild what is above it.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final router = ref.read(routerProvider);
      _router = router;
      router.routerDelegate.addListener(_onRoute);
      setState(() {});
    });
  }

  @override
  void dispose() {
    _router?.routerDelegate.removeListener(_onRoute);
    super.dispose();
  }

  void _onRoute() {
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final incoming = ref.watch(incomingCallProvider);
    final router = _router;
    // Not before the first look at the backend: the app opened by the
    // ringing notification must stay over the lock screen until it knows
    // whether that call still rings.
    if (router != null && incoming.checked) {
      final show =
          incoming.visible != null || Routes.isAnyCall(router.currentPath);
      if (show != _shown) {
        _shown = show;
        // After this frame: telling the phone is not part of building.
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (!mounted) return;
          unawaited(ref.read(callDeviceProvider).showOverLockScreen(show));
        });
      }
    }
    return widget.child;
  }
}
