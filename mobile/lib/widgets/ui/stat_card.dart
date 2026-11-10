import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'app_card.dart';

// One of the two-column figure cards: a tinted icon, a label, a big colored
// number and the diagonal arrow (mobile-app.md §4.1, 10).
class StatCard extends StatelessWidget {
  const StatCard({
    super.key,
    required this.icon,
    required this.label,
    required this.value,
    this.color,
    this.onTap,
  });

  final IconData icon;
  final String label;
  final String value;
  final Color? color;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final tint = color ?? p.brand;
    final theme = Theme.of(context);
    return AppCard(
      onTap: onTap,
      shadow: true,
      bordered: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: tint.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(Radii.sm),
            ),
            child: Icon(icon, color: tint, size: 26),
          ),
          const SizedBox(height: Space.sm),
          Text(label, style: theme.textTheme.bodyMedium),
          const SizedBox(height: Space.xxs),
          Row(
            children: [
              // Long amounts ("₫1,250,000") shrink instead of being cut.
              Expanded(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text(
                    value,
                    maxLines: 1,
                    style: theme.textTheme.headlineSmall?.copyWith(color: tint),
                  ),
                ),
              ),
              const SizedBox(width: Space.xs),
              if (onTap != null)
                Container(
                  padding: const EdgeInsets.all(6),
                  decoration: BoxDecoration(
                    color: tint.withValues(alpha: 0.1),
                    shape: BoxShape.circle,
                  ),
                  child: Icon(Icons.north_east_rounded, size: 18, color: tint),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
