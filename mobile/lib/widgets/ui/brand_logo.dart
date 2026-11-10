import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';

// The scale mark and "LegalMateVN". `onBrand` draws it white for the red
// headers.
class BrandLogo extends StatelessWidget {
  const BrandLogo({super.key, this.onBrand = false, this.size = 36});

  final bool onBrand;
  final double size;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            color: onBrand ? Colors.white.withValues(alpha: 0.2) : p.brand,
            borderRadius: BorderRadius.circular(size * 0.3),
          ),
          child: Icon(
            Icons.balance_rounded,
            color: onBrand ? Colors.white : p.onBrand,
            size: size * 0.6,
          ),
        ),
        SizedBox(width: size * 0.28),
        Text(
          'LegalMateVN',
          style: TextStyle(
            fontSize: size * 0.58,
            fontWeight: FontWeight.w700,
            letterSpacing: -0.2,
            color: onBrand ? Colors.white : p.textPrimary,
          ),
        ),
      ],
    );
  }
}
