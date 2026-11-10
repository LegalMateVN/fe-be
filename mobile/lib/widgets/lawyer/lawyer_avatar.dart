import 'package:flutter/material.dart';

import '../../utils/format.dart';

// The photo, or the initials on the brand color like the web.
class LawyerAvatar extends StatelessWidget {
  const LawyerAvatar({
    super.key,
    required this.name,
    this.avatarUrl,
    this.radius = 28,
  });

  final String name;
  final String? avatarUrl;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final url = avatarUrl;
    return CircleAvatar(
      radius: radius,
      backgroundColor: scheme.primaryContainer,
      foregroundImage: url == null ? null : NetworkImage(url),
      child: Text(
        nameInitials(name),
        style: TextStyle(
          color: scheme.onPrimaryContainer,
          fontWeight: FontWeight.w700,
          fontSize: radius * 0.6,
        ),
      ),
    );
  }
}
