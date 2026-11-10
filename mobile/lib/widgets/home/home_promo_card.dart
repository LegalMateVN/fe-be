import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_card.dart';
import '../ui/app_chip.dart';

class PromoAction {
  const PromoAction(this.label, this.onTap, {this.key});

  final String label;
  final VoidCallback onTap;
  final Key? key;
}

// The big card on the home header (Tammi's "Dịch vụ gói gọn trong 1
// chạm"): a two-line promise, a large mark, and pill shortcuts under it.
class HomePromoCard extends StatelessWidget {
  const HomePromoCard({
    super.key,
    required this.title,
    required this.subtitle,
    required this.actions,
  });

  final String title;
  final String subtitle;
  final List<PromoAction> actions;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final theme = Theme.of(context);
    return AppCard(
      bordered: false,
      shadow: true,
      padding: const EdgeInsets.fromLTRB(Space.lg, Space.lg, 0, Space.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: theme.textTheme.headlineMedium),
                    const SizedBox(height: Space.xs),
                    Text(subtitle, style: theme.textTheme.bodySmall),
                  ],
                ),
              ),
              Container(
                margin: const EdgeInsets.only(right: Space.lg, left: Space.sm),
                width: 84,
                height: 84,
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [p.brand, p.brandDark],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.circular(Radii.lg),
                  boxShadow: Shadows.floating,
                ),
                child: const Icon(
                  Icons.balance_rounded,
                  color: Colors.white,
                  size: 46,
                ),
              ),
            ],
          ),
          const SizedBox(height: Space.md),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                for (var i = 0; i < actions.length; i++) ...[
                  AppChip(
                    key: actions[i].key,
                    label: actions[i].label,
                    selected: i == 0,
                    onTap: actions[i].onTap,
                  ),
                  const SizedBox(width: Space.xs),
                ],
                const SizedBox(width: Space.sm),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
