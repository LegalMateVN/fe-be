import 'package:flutter/material.dart';

// The red LM logo in a white rounded tile: the same picture as the launcher
// icon and the native splash (tool/brand_assets.py draws that one with the
// same proportions), so it reads on the red headers and on plain pages alike.
class BrandMark extends StatelessWidget {
  const BrandMark({super.key, this.size = 36});

  final double size;

  static const asset = 'assets/branding/logo_mark.png';

  // The native splash's tile: 540 px of a 1152 px image iOS reads as @4x.
  // The wait screen shows it at this size and place, so the hand-over from
  // the splash doesn't jump.
  static const splashSize = 135.0;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    alignment: Alignment.center,
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(size * 0.27),
      boxShadow: [
        BoxShadow(
          color: Colors.black.withValues(alpha: 0.27),
          blurRadius: size * 0.1,
          offset: Offset(0, size * 0.03),
        ),
      ],
    ),
    child: Image.asset(
      asset,
      width: size * 0.76,
      // The source is 757 px wide; decode only what the tile shows.
      cacheWidth: (size * 0.76 * MediaQuery.devicePixelRatioOf(context))
          .ceil(),
      filterQuality: FilterQuality.medium,
      // The name is written beside it wherever it shows.
      excludeFromSemantics: true,
    ),
  );
}
