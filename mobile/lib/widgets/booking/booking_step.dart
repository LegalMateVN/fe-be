import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_card.dart';

// One numbered step of the booking form, in its own card.
class BookingStep extends StatelessWidget {
  const BookingStep({
    super.key,
    required this.number,
    required this.title,
    required this.child,
  });

  final int number;
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final theme = Theme.of(context);
    return AppCard(
      bordered: false,
      shadow: true,
      padding: const EdgeInsets.all(Space.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                width: 24,
                height: 24,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: p.brandSoft,
                  shape: BoxShape.circle,
                ),
                child: Text(
                  '$number',
                  style: theme.textTheme.labelMedium?.copyWith(color: p.brand),
                ),
              ),
              const SizedBox(width: Space.xs),
              Expanded(child: Text(title, style: theme.textTheme.titleSmall)),
            ],
          ),
          const SizedBox(height: Space.sm),
          child,
        ],
      ),
    );
  }
}
