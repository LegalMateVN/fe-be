import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'count_badge.dart';

enum CircleIconTone {
  // Grey disc: header actions ("+", filter).
  muted,
  // White disc with a light border: on cards and gradients.
  light,
  // Black disc, white icon: the back button.
  dark,
  // Red disc: brand action (the AI button).
  brand,
}

// The round icon buttons of the design, with an optional count badge.
class CircleIconButton extends StatelessWidget {
  const CircleIconButton({
    super.key,
    required this.icon,
    required this.onPressed,
    this.tooltip,
    this.tone = CircleIconTone.muted,
    this.size = Sizes.circleButton,
    this.badge = 0,
  });

  final IconData icon;
  final VoidCallback? onPressed;
  final String? tooltip;
  final CircleIconTone tone;
  final double size;
  final int badge;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final (background, foreground, border) = switch (tone) {
      CircleIconTone.muted => (p.surfaceMuted, p.textPrimary, null),
      CircleIconTone.light => (p.surface, p.textPrimary, p.border),
      CircleIconTone.dark => (p.ink, p.onInk, null),
      CircleIconTone.brand => (p.brand, p.onBrand, null),
    };
    final button = Material(
      color: background,
      shape: CircleBorder(
        side: border == null ? BorderSide.none : BorderSide(color: border),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onPressed,
        child: SizedBox.square(
          dimension: size,
          child: Icon(icon, color: foreground, size: size * 0.5),
        ),
      ),
    );
    final withBadge = badge > 0
        ? Stack(
            clipBehavior: Clip.none,
            children: [
              button,
              Positioned(top: -4, right: -4, child: CountBadge(badge)),
            ],
          )
        : button;
    return tooltip == null
        ? withBadge
        : Tooltip(message: tooltip!, child: withBadge);
  }
}

// The black round back button of detail pages.
class BackCircleButton extends StatelessWidget {
  const BackCircleButton({super.key, this.onPressed});

  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => CircleIconButton(
    key: const Key('page.back'),
    icon: Icons.chevron_left_rounded,
    tone: CircleIconTone.dark,
    size: 36,
    tooltip: MaterialLocalizations.of(context).backButtonTooltip,
    onPressed: onPressed ?? () => Navigator.maybePop(context),
  );
}
