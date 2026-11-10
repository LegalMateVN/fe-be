import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../utils/format.dart';

// A round photo, or the initials on a soft brand disc.
class AppAvatar extends StatelessWidget {
  const AppAvatar({
    super.key,
    required this.name,
    this.imageUrl,
    this.size = 48,
    this.solid = false,
  });

  final String name;
  final String? imageUrl;
  final double size;
  // Brand red disc with white initials (the profile header).
  final bool solid;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final url = imageUrl;
    return CircleAvatar(
      radius: size / 2,
      backgroundColor: solid ? p.brand : p.brandSoft,
      foregroundImage: url == null ? null : NetworkImage(url),
      child: Text(
        nameInitials(name),
        style: TextStyle(
          color: solid ? p.onBrand : p.brand,
          fontWeight: FontWeight.w700,
          fontSize: size * 0.36,
        ),
      ),
    );
  }
}
