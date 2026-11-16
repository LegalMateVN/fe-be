import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_switch.dart';

// A bordered on/off line with a hint, as ModeSwitch in the web's service
// dialog.
class SwitchRow extends StatelessWidget {
  const SwitchRow({
    super.key,
    required this.label,
    required this.hint,
    required this.value,
    required this.onChanged,
    this.icon,
    this.switchKey,
  });

  final String label;
  final String hint;
  final bool value;
  // Null disables it.
  final ValueChanged<bool>? onChanged;
  final IconData? icon;
  final Key? switchKey;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.fromLTRB(
        Space.sm,
        Space.xs,
        Space.xs,
        Space.xs,
      ),
      decoration: BoxDecoration(
        border: Border.all(color: value ? p.brand : p.border),
        borderRadius: BorderRadius.circular(Radii.md),
      ),
      child: Row(
        children: [
          if (icon != null) ...[
            Icon(icon, size: 20, color: value ? p.brand : p.textSecondary),
            const SizedBox(width: Space.xs),
          ],
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: theme.textTheme.titleSmall),
                const SizedBox(height: 2),
                Text(hint, style: theme.textTheme.bodySmall),
              ],
            ),
          ),
          AppSwitch(key: switchKey, value: value, onChanged: onChanged),
        ],
      ),
    );
  }
}
