import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';

// The green check after a verified name.
class VerifiedBadge extends StatelessWidget {
  const VerifiedBadge({super.key, this.size = 18});

  final double size;

  @override
  Widget build(BuildContext context) =>
      Icon(Icons.verified_rounded, size: size, color: context.palette.success);
}
