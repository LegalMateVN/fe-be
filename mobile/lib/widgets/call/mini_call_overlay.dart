import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../router/app_router.dart';
import '../../router/routes.dart';
import '../../state/call_state.dart';
import 'mini_call_window.dart';

// Holds the shrunk call's window over every screen of the app (mounted
// once around the router, under the ringer). Hidden while the call's own
// screen is on top.
class MiniCallOverlay extends ConsumerStatefulWidget {
  const MiniCallOverlay({super.key, required this.child});

  final Widget child;

  @override
  ConsumerState<MiniCallOverlay> createState() => _MiniCallOverlayState();
}

class _MiniCallOverlayState extends ConsumerState<MiniCallOverlay> {
  GoRouter? _router;

  @override
  void initState() {
    super.initState();
    // After the first frame, as IncomingCallOverlay: reading the router
    // while this subtree is first built would rebuild what is above it.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final router = ref.read(routerProvider);
      _router = router;
      router.routerDelegate.addListener(_onRoute);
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
    final call = ref.watch(minimizedCallProvider);
    final router = _router;
    final onCallScreen =
        call != null &&
        Routes.isCall(router?.currentPath ?? '', call.conversationSlug);
    return Stack(
      children: [
        widget.child,
        if (call != null && router != null && !onCallScreen)
          MiniCallWindow(
            key: ValueKey(call),
            args: call,
            onOpen: () => router.push(
              Routes.call(call.conversationSlug, video: call.withVideo),
            ),
          ),
      ],
    );
  }
}
