import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';

// The red LM logo in a white rounded tile: the same picture as the launcher
// icon and the native splash (tool/brand_assets.py), so it reads on the red
// headers and on plain pages alike.
class BrandMark extends StatelessWidget {
  const BrandMark({super.key, this.size = 36});

  final double size;

  static const asset = 'assets/branding/logo_mark.png';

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
          color: Colors.black.withValues(alpha: 0.18),
          blurRadius: size * 0.2,
          offset: Offset(0, size * 0.05),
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
      // The name is written beside it.
      excludeFromSemantics: true,
    ),
  );
}

// The mark and "LegalMateVN", side by side or stacked. `onBrand` draws the
// name white for the red headers.
class BrandLogo extends StatelessWidget {
  const BrandLogo({
    super.key,
    this.onBrand = false,
    this.size = 36,
    this.direction = Axis.horizontal,
  });

  final bool onBrand;
  final double size;
  final Axis direction;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final horizontal = direction == Axis.horizontal;
    return Flex(
      direction: direction,
      mainAxisSize: MainAxisSize.min,
      children: [
        BrandMark(size: size),
        SizedBox(
          width: horizontal ? size * 0.28 : 0,
          height: horizontal ? 0 : size * 0.3,
        ),
        Text(
          'LegalMateVN',
          style: TextStyle(
            fontSize: horizontal ? size * 0.58 : size * 0.33,
            fontWeight: FontWeight.w700,
            letterSpacing: -0.2,
            color: onBrand ? Colors.white : p.textPrimary,
          ),
        ),
      ],
    );
  }
}
