import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

// A short line on a dark pill over the call ("Trần B joined the call",
// "Weak connection"), readable over any picture.
class CallPill extends StatelessWidget {
  const CallPill({super.key, required this.text, this.icon, this.color});

  final String text;
  final IconData? icon;
  // The text and icon; white unless it is a warning.
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final color = this.color ?? Colors.white;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: CallColors.scrim,
        borderRadius: Radii.pillAll,
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: Space.sm,
          vertical: Space.xxs + 2,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null) ...[
              Icon(icon, size: 16, color: color),
              const SizedBox(width: Space.xxs),
            ],
            Flexible(
              child: Text(
                text,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.labelMedium
                    ?.copyWith(color: color),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
