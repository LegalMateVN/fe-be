import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../theme/tokens/images.dart';
import '../ui/app_card.dart';
import '../ui/app_chip.dart';

class PromoAction {
  const PromoAction(this.label, this.onTap, {this.key});

  final String label;
  final VoidCallback onTap;
  final Key? key;
}

// The big card on the home header (Tammi's "Dịch vụ gói gọn trong 1
// chạm"): a two-line promise, a photo with the app's mark on it, and pill
// shortcuts under it.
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

  static const _photoSize = 92.0;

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
              Padding(
                padding: const EdgeInsets.only(right: Space.lg, left: Space.sm),
                child: SizedBox(
                  width: _photoSize,
                  height: _photoSize,
                  child: Stack(
                    clipBehavior: Clip.none,
                    children: [
                      Positioned.fill(
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(Radii.lg),
                            boxShadow: Shadows.floating,
                          ),
                          child: ClipRRect(
                            borderRadius: BorderRadius.circular(Radii.lg),
                            child: Image.asset(
                              AppImages.justice,
                              fit: BoxFit.cover,
                              // The scales, not the wall beside them.
                              alignment: const Alignment(-0.25, 0),
                            ),
                          ),
                        ),
                      ),
                      // The app's mark as a badge on the photo's corner.
                      Positioned(
                        right: -Space.xs,
                        bottom: -Space.xs,
                        child: Container(
                          padding: const EdgeInsets.all(Space.xxs + 2),
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              colors: [p.brand, p.brandDark],
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                            ),
                            shape: BoxShape.circle,
                            border: Border.all(color: p.surface, width: 2),
                          ),
                          child: Icon(
                            Icons.balance_rounded,
                            color: p.onBrand,
                            size: 18,
                          ),
                        ),
                      ),
                    ],
                  ),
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
