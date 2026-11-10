import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';

// The red-to-grey wash behind hero pages (mobile-app.md §4.1, 1).
class GradientHeader extends StatelessWidget {
  const GradientHeader({super.key, required this.height});

  final double height;

  @override
  Widget build(BuildContext context) {
    final colors = context.palette.headerGradient;
    return Container(
      height: height,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: colors,
          stops: const [0, 0.35, 0.72, 1],
        ),
      ),
    );
  }
}
