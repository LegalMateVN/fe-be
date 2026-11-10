import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';

// Five stars, `filled` of them gold.
class RatingStars extends StatelessWidget {
  const RatingStars({super.key, required this.filled, this.size = 16});

  final int filled;
  final double size;

  @override
  Widget build(BuildContext context) {
    final color = context.palette.star;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 1; i <= 5; i++)
          Icon(
            i <= filled ? Icons.star_rounded : Icons.star_outline_rounded,
            size: size,
            color: color,
          ),
      ],
    );
  }
}
