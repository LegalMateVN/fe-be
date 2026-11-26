import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

// One picture of a call. The video is laid out at its own shape inside the
// tile, filling it (`BoxFit.cover`, the edges cut off) or whole
// (`BoxFit.contain`): a wide web camera on an upright phone would
// otherwise lose both sides. Shown whole, the space around it is the same
// picture blown up and blurred (`backdrop`), as phone video calls do,
// rather than black bands. While the camera is off the person's photo
// stands in for it.
//
// The video stays in the tree while the camera is off, so turning it back
// on does not build a new native view.
class CallVideoTile extends StatelessWidget {
  const CallVideoTile({
    super.key,
    required this.video,
    required this.aspect,
    required this.fit,
    required this.cameraOn,
    required this.placeholder,
    this.backdrop,
    this.badge,
    this.radius = 0,
  });

  final Widget video;
  // A second picture of the same stream, blurred behind a picture shown
  // whole.
  final Widget? backdrop;
  // Width / height of the picture; null until Agora reports it, and the
  // video then simply fills the tile.
  final double? aspect;
  final BoxFit fit;
  final bool cameraOn;
  // The photo shown instead, given the size it should take.
  final Widget Function(double size) placeholder;
  // A small sign in the bottom corner (the other side's muted microphone).
  final Widget? badge;
  final double radius;

  // The size the video is laid out at inside `box`.
  static Size videoSize(Size box, double? aspect, BoxFit fit) {
    if (aspect == null || aspect <= 0 || box.isEmpty) return box;
    final widthFromHeight = box.height * aspect;
    final width = fit == BoxFit.cover
        ? math.max(box.width, widthFromHeight)
        : math.min(box.width, widthFromHeight);
    return Size(width, width / aspect);
  }

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: ColoredBox(
        color: CallColors.stage,
        child: LayoutBuilder(
          builder: (context, constraints) {
            final box = constraints.biggest;
            final size = videoSize(box, aspect, fit);
            final backdrop = this.backdrop;
            final blurred =
                backdrop != null &&
                cameraOn &&
                aspect != null &&
                size != box &&
                fit == BoxFit.contain;
            final cover = videoSize(box, aspect, BoxFit.cover);
            return Stack(
              fit: StackFit.expand,
              children: [
                if (blurred) ...[
                  OverflowBox(
                    minWidth: cover.width,
                    maxWidth: cover.width,
                    minHeight: cover.height,
                    maxHeight: cover.height,
                    child: backdrop,
                  ),
                  BackdropFilter(
                    key: const Key('call.tileBlur'),
                    filter: ui.ImageFilter.blur(sigmaX: 28, sigmaY: 28),
                    child: const ColoredBox(color: CallColors.blurTint),
                  ),
                ],
                OverflowBox(
                  minWidth: size.width,
                  maxWidth: size.width,
                  minHeight: size.height,
                  maxHeight: size.height,
                  child: video,
                ),
                if (!cameraOn)
                  ColoredBox(
                    key: const Key('call.tileCameraOff'),
                    color: CallColors.tile,
                    child: Center(child: placeholder(box.shortestSide * 0.42)),
                  ),
                if (badge != null)
                  Positioned(left: Space.xs, bottom: Space.xs, child: badge!),
              ],
            );
          },
        ),
      ),
    );
  }
}
