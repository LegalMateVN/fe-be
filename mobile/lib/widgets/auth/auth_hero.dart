import 'package:flutter/material.dart';

import '../../theme/tokens/dimens.dart';

// The top of the sign-in screens on the red gradient: a big greeting and the
// brand, like Tammi's "Hello! viettel tammi".
class AuthHero extends StatelessWidget {
  const AuthHero({super.key, required this.greeting});

  final String greeting;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(0, Space.xxl, 0, Space.xxl),
    child: Column(
      children: [
        Text(
          greeting,
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: 44,
            height: 1.1,
            fontWeight: FontWeight.w700,
            color: Colors.white.withValues(alpha: 0.85),
          ),
        ),
        const SizedBox(height: Space.xs),
        const Text(
          'LegalMateVN',
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: 40,
            height: 1.1,
            fontWeight: FontWeight.w700,
            letterSpacing: -0.5,
            color: Colors.white,
          ),
        ),
      ],
    ),
  );
}
