import 'package:flutter/material.dart';

import '../../theme/tokens/dimens.dart';
import '../../widgets/layout/gradient_header.dart';
import '../../widgets/ui/brand_logo.dart';

// While the saved session is being refreshed at start-up.
class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
    body: Stack(
      children: [
        GradientHeader(height: MediaQuery.sizeOf(context).height),
        const Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              BrandLogo(onBrand: true, size: 80, direction: Axis.vertical),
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
  );
}
