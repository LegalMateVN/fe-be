import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_card.dart';

class QuickAction {
  const QuickAction({
    required this.icon,
    required this.label,
    required this.onTap,
    this.key,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final Key? key;
}

// A row of service icons with labels (Tammi's "Di chuyển · SIM du lịch ·
// Đặt thuốc").
class QuickActionsCard extends StatelessWidget {
  const QuickActionsCard({super.key, required this.actions});

  final List<QuickAction> actions;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return AppCard(
      bordered: false,
      shadow: true,
      padding: const EdgeInsets.symmetric(
        vertical: Space.md,
        horizontal: Space.xs,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (final action in actions)
            Expanded(
              child: InkWell(
                key: action.key,
                onTap: action.onTap,
                borderRadius: BorderRadius.circular(Radii.md),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: Space.xs),
                  child: Column(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: p.brandSoft,
                          borderRadius: BorderRadius.circular(Radii.md),
                        ),
                        child: Icon(action.icon, color: p.brand, size: 26),
                      ),
                      const SizedBox(height: Space.xs),
                      Text(
                        action.label,
                        textAlign: TextAlign.center,
                        maxLines: 2,
                        style: Theme.of(context).textTheme.labelMedium,
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
