import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../theme/tokens/images.dart';

// The top of the sign-in screens on the red gradient: a big greeting and the
// brand, like Tammi's "Hello! viettel tammi", over a photo of a consultation
// tinted red (the web's auth-shell.tsx puts its photo behind the same
// words).
class AuthHero extends StatelessWidget {
  const AuthHero({super.key, required this.greeting});

  final String greeting;

  static const _height = 188.0;

  @override
  Widget build(BuildContext context) {
    final tint = context.palette.headerGradient.first;
    return Padding(
      padding: const EdgeInsets.fromLTRB(0, Space.md, 0, Space.lg),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(Radii.xl),
        child: SizedBox(
          height: _height,
          child: Stack(
            fit: StackFit.expand,
            children: [
              Image.asset(
                AppImages.consultation,
                fit: BoxFit.cover,
                alignment: const Alignment(0.3, -0.2),
              ),
              // Keeps the white words readable on any part of the photo.
              DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      tint.withValues(alpha: 0.55),
                      tint.withValues(alpha: 0.88),
                    ],
                  ),
                ),
              ),
              Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      greeting,
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 40,
                        height: 1.1,
                        fontWeight: FontWeight.w700,
                        color: Colors.white.withValues(alpha: 0.9),
                      ),
                    ),
                    const SizedBox(height: Space.xs),
                    const Text(
                      'LegalMateVN',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 36,
                        height: 1.1,
                        fontWeight: FontWeight.w700,
                        letterSpacing: -0.5,
                        color: Colors.white,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
