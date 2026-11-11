import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';

// Five stars to tap for a rating of 1 to 5 (0 = none picked yet).
class StarInput extends StatelessWidget {
  const StarInput({super.key, required this.value, required this.onChanged});

  final int value;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Row(
      children: [
        for (var star = 1; star <= 5; star++)
          IconButton(
            key: Key('review.star.$star'),
            onPressed: () => onChanged(star),
            visualDensity: VisualDensity.compact,
            icon: Icon(
              star <= value ? Icons.star_rounded : Icons.star_outline_rounded,
              size: 34,
              color: star <= value ? p.star : p.textSecondary,
            ),
          ),
      ],
    );
  }
}
