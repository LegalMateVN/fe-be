import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

enum CallButtonTone {
  // Translucent white disc on the dark call screen.
  normal,
  // Red: hang up, decline.
  danger,
  // Green: answer.
  success,
}

// The round controls of a call, with their label underneath, as a phone's
// call screen has them (the web's RoundButton). `active` is the switched
// off state (muted, camera down), which reads as the lit one.
class CallRoundButton extends StatelessWidget {
  const CallRoundButton({
    super.key,
    required this.icon,
    required this.label,
    required this.onPressed,
    this.onLongPress,
    this.tone = CallButtonTone.normal,
    this.active = false,
    this.busy = false,
    this.size = 56,
  });

  final IconData icon;
  final String label;
  final VoidCallback? onPressed;
  final VoidCallback? onLongPress;
  final CallButtonTone tone;
  final bool active;
  final bool busy;
  final double size;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final (background, foreground) = switch (tone) {
      CallButtonTone.danger => (p.brand, Colors.white),
      CallButtonTone.success => (p.success, Colors.white),
      CallButtonTone.normal when active => (Colors.white, Colors.black87),
      CallButtonTone.normal => (Colors.white24, Colors.white),
    };
    final enabled = onPressed != null && !busy;
    return Semantics(
      button: true,
      label: label,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Opacity(
            opacity: enabled || busy ? 1 : 0.4,
            child: Material(
              color: background,
              shape: const CircleBorder(),
              clipBehavior: Clip.antiAlias,
              child: InkWell(
                onTap: enabled ? onPressed : null,
                onLongPress: enabled ? onLongPress : null,
                child: SizedBox.square(
                  dimension: size,
                  child: busy
                      ? Padding(
                          padding: EdgeInsets.all(size * 0.32),
                          child: CircularProgressIndicator(
                            strokeWidth: 2.4,
                            color: foreground,
                          ),
                        )
                      : Icon(icon, color: foreground, size: size * 0.42),
                ),
              ),
            ),
          ),
          const SizedBox(height: Space.xs),
          SizedBox(
            width: size + Space.md,
            child: Text(
              label,
              textAlign: TextAlign.center,
              maxLines: 2,
              style: Theme.of(context).textTheme.labelSmall
                  ?.copyWith(color: Colors.white),
            ),
          ),
        ],
      ),
    );
  }
}
