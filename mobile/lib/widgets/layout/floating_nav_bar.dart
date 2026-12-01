import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/count_badge.dart';

class NavItem {
  const NavItem({
    required this.icon,
    required this.activeIcon,
    required this.label,
    this.badge = 0,
  });

  final IconData icon;
  final IconData activeIcon;
  final String label;
  final int badge;
}

// The floating tab bar (mobile-app.md §4.1, 2): a rounded white block off
// the screen edges, the chosen tab in red, red count badges.
class FloatingNavBar extends StatelessWidget {
  const FloatingNavBar({
    super.key,
    required this.items,
    required this.currentIndex,
    required this.onTap,
  });

  final List<NavItem> items;
  final int currentIndex;
  final ValueChanged<int> onTap;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final theme = Theme.of(context);
    return SafeArea(
      top: false,
      minimum: const EdgeInsets.only(bottom: Space.xs),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(Space.sm, 0, Space.sm, Space.xs),
        child: Container(
          height: Sizes.navBar,
          decoration: BoxDecoration(
            color: p.surface.withValues(alpha: 0.97),
            borderRadius: BorderRadius.circular(Radii.xl + 6),
            border: Border.all(color: p.border),
            boxShadow: Shadows.floating,
          ),
          child: Row(
            children: [
              for (var i = 0; i < items.length; i++)
                Expanded(
                  child: _NavButton(
                    item: items[i],
                    selected: i == currentIndex,
                    onTap: () => onTap(i),
                    textStyle: theme.textTheme.labelSmall,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _NavButton extends StatelessWidget {
  const _NavButton({
    required this.item,
    required this.selected,
    required this.onTap,
    required this.textStyle,
  });

  final NavItem item;
  final bool selected;
  final VoidCallback onTap;
  final TextStyle? textStyle;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final color = selected ? p.brand : p.textPrimary;
    return Semantics(
      selected: selected,
      button: true,
      label: item.label,
      child: InkResponse(
        key: Key('nav.${item.label}'),
        onTap: onTap,
        radius: 36,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Stack(
              clipBehavior: Clip.none,
              children: [
                Icon(
                  selected ? item.activeIcon : item.icon,
                  color: color,
                  size: 26,
                ),
                if (item.badge > 0)
                  Positioned(
                    top: -6,
                    right: -12,
                    child: CountBadge(item.badge),
                  ),
              ],
            ),
            const SizedBox(height: 4),
            // Five tabs on a narrow phone (354dp) leave ~67dp each: a long
            // label ("Tổng quan", "Tài khoản") shrinks to fit instead of
            // being cut, and keeps a gap from its neighbours.
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Space.xxs),
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  item.label,
                  maxLines: 1,
                  softWrap: false,
                  style: textStyle?.copyWith(
                    color: color,
                    fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
