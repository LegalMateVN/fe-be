import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../state/call_state.dart';
import '../../theme/tokens/colors.dart';
import 'call_thumbnail.dart';

// Android shows the app itself, shrunk, in the system's floating window
// when the app is left during a call (services/call_media.dart). There the
// call alone fills it — the other side's picture or photo, ourselves in
// the corner, the clock — over whatever screen was open: the call's own,
// or another with the call shrunk in the app. Mounted once around the
// router, above the ringer and the shrunk call's window.
class CallPipLayer extends ConsumerWidget {
  const CallPipLayer({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final call = ref.watch(pictureInPictureCallProvider);
    return Stack(
      children: [
        child,
        if (call != null)
          Positioned.fill(
            child: ColoredBox(
              key: const Key('call.pip'),
              color: CallColors.stage,
              child: CallThumbnail(args: call),
            ),
          ),
      ],
    );
  }
}
