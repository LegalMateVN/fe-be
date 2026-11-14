import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'quick_actions_card.dart';

// One service on the curved carousel: an icon well and its label. The
// carousel sets how big it is and how far down the arc it sits; `emphasis`
// (1 in the centre, 0 one step away) turns the well into the red one with a
// bold label.
class ArcServiceItem extends StatelessWidget {
  const ArcServiceItem({
    super.key,
    required this.action,
    required this.wellSize,
    required this.wellCenterY,
    required this.emphasis,
    required this.width,
  });

  final QuickAction action;
  final double wellSize;
  // Middle of the well, from the top of the carousel.
  final double wellCenterY;
  final double emphasis;
  final double width;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final theme = Theme.of(context);
    final t = emphasis.clamp(0.0, 1.0);
    final iconColor = Color.lerp(p.brand, p.onBrand, t)!;
    final label = theme.textTheme.labelMedium;
    return Padding(
      padding: EdgeInsets.only(top: wellCenterY - wellSize / 2),
      child: Align(
        alignment: Alignment.topCenter,
        child: GestureDetector(
          key: action.key,
          behavior: HitTestBehavior.opaque,
          onTap: action.onTap,
          child: SizedBox(
            width: width,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: wellSize,
                  height: wellSize,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [
                        Color.lerp(p.brandSoft, p.brand, t)!,
                        Color.lerp(p.brandSoft, p.brandDark, t)!,
                      ],
                    ),
                    boxShadow: t > 0.5 ? Shadows.floating : null,
                  ),
                  child: Icon(
                    action.icon,
                    color: iconColor,
                    size: wellSize * 0.46,
                  ),
                ),
                const SizedBox(height: Space.xs),
                Text(
                  action.label,
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: label?.copyWith(
                    fontWeight: t > 0.5 ? FontWeight.w700 : FontWeight.w500,
                    color: t > 0.5 ? p.textPrimary : p.textSecondary,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
