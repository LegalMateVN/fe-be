import 'package:flutter/material.dart';

import '../../theme/tokens/dimens.dart';
import '../../widgets/layout/gradient_header.dart';
import '../../widgets/ui/brand_logo.dart';

// While the saved session is being refreshed at start-up. The tile sits
// where the native splash drew it (dead centre, same size), and the name and
// the spinner go below it, so the splash hands over without a jump.
class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  static const _tile = BrandMark.splashSize;

  @override
  Widget build(BuildContext context) => Scaffold(
    body: LayoutBuilder(
      builder: (context, constraints) => Stack(
        children: [
          GradientHeader(height: constraints.maxHeight),
          const Center(child: BrandMark(size: _tile)),
          Positioned(
            top: constraints.maxHeight / 2 + _tile / 2 + Space.xl,
            left: 0,
            right: 0,
            child: const Column(
              children: [
                Text(
                  'LegalMateVN',
                  style: TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.w700,
                    letterSpacing: -0.2,
                    color: Colors.white,
                  ),
                ),
                SizedBox(height: Space.xl),
                SizedBox.square(
                  dimension: 24,
                  child: CircularProgressIndicator(
                    strokeWidth: 2.5,
                    color: Colors.white,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    ),
  );
}
