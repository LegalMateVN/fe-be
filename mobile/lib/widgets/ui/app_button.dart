import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

enum AppButtonVariant {
  // Black pill: the main action of a screen ("Hoàn thành").
  primary,
  // Red pill: brand call to action.
  brand,
  // Thin outline pill: the second choice.
  outline,
  // Text only.
  ghost,
}

// The pill button of the design (mobile-app.md §4.1, 6). Full width by
// default; shows a spinner and ignores taps while `loading`.
class AppButton extends StatelessWidget {
  const AppButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.variant = AppButtonVariant.primary,
    this.icon,
    this.leading,
    this.loading = false,
    this.expand = true,
    this.compact = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final AppButtonVariant variant;
  final IconData? icon;
  // A picture in place of `icon` (the Google logo).
  final Widget? leading;
  final bool loading;
  final bool expand;
  // 40 high instead of 52, for buttons inside cards and rows.
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final (background, foreground, border) = switch (variant) {
      AppButtonVariant.primary => (p.ink, p.onInk, null),
      AppButtonVariant.brand => (p.brand, p.onBrand, null),
      AppButtonVariant.outline => (p.surface, p.textPrimary, p.border),
      AppButtonVariant.ghost => (Colors.transparent, p.brand, null),
    };
    final enabled = onPressed != null && !loading;
    final textStyle = Theme.of(context).textTheme.labelLarge
        ?.copyWith(color: foreground, fontSize: compact ? 14 : 16);

    final child = loading
        ? SizedBox.square(
            dimension: 20,
            child: CircularProgressIndicator(
              strokeWidth: 2.4,
              color: foreground,
            ),
          )
        : Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (leading != null) ...[
                leading!,
                const SizedBox(width: Space.sm),
              ] else if (icon != null) ...[
                Icon(icon, size: compact ? 18 : 20, color: foreground),
                const SizedBox(width: Space.xs),
              ],
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textStyle,
                ),
              ),
            ],
          );

    return Opacity(
      opacity: onPressed == null ? 0.45 : 1,
      child: SizedBox(
        width: expand ? double.infinity : null,
        height: compact ? 40 : Sizes.button,
        child: Material(
          color: background,
          shape: StadiumBorder(
            side: border == null ? BorderSide.none : BorderSide(color: border),
          ),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: enabled ? onPressed : null,
            child: Padding(
              padding: EdgeInsets.symmetric(
                horizontal: compact ? Space.md : Space.xl,
              ),
              child: Center(child: child),
            ),
          ),
        ),
      ),
    );
  }
}
