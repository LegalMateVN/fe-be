import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../state/call_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../messenger/party_avatar.dart';
import 'call_clock.dart';
import 'call_pill.dart';
import 'call_video_tile.dart';

// The call at a glance, filling a small frame: the other side's picture
// (or their photo on a voice call) with the call's clock, and ourselves
// in its corner while our camera is on. What the shrunk call's window
// over the app shows (MiniCallWindow), and the system's floating window
// when the app is left (CallPipLayer).
class CallThumbnail extends ConsumerWidget {
  const CallThumbnail({super.key, required this.args});

  final CallArgs args;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final provider = callProvider(args);
    final state = ref.watch(provider);
    final room = state.room;
    if (room == null) return const ColoredBox(color: CallColors.tile);
    final media = ref.read(provider.notifier).media;
    final video = media != null && state.remoteVideo;
    final call = state.activeCall;
    return LayoutBuilder(
      builder: (context, constraints) {
        final size = constraints.biggest;
        return Stack(
          fit: StackFit.expand,
          children: [
            CallVideoTile(
              video: video ? media.remoteView() : const SizedBox.shrink(),
              aspect: state.remoteAspect,
              fit: BoxFit.cover,
              cameraOn: video,
              placeholder: (size) =>
                  PartyAvatar(party: room.otherParty, size: size),
            ),
            if (state.cameraOn && media != null)
              Positioned(
                key: const Key('call.miniSelf'),
                top: Space.xxs,
                right: Space.xxs,
                width: size.shortestSide * 0.36,
                height:
                    size.shortestSide *
                    0.36 /
                    (state.localAspect ?? 3 / 4).clamp(9 / 16, 16 / 9),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(Radii.xs),
                  child: ColoredBox(
                    color: CallColors.stage,
                    child: media.localView(),
                  ),
                ),
              ),
            if (call?.answeredAt != null)
              Positioned(
                left: Space.xxs,
                right: Space.xxs,
                bottom: Space.xxs,
                child: Center(
                  child: CallTicker(
                    active: true,
                    builder: (context, now) => CallPill(
                      icon: state.remoteMuted ? Icons.mic_off_rounded : null,
                      text: callElapsed(call!.answeredAt!, now),
                    ),
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}
