import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';

// An on/off switch that stays easy to see when off: a grey outline and
// thumb on the card instead of the faint default track. Green when on.
// Null `onChanged` disables it (dimmed).
class AppSwitch extends StatelessWidget {
  const AppSwitch({super.key, required this.value, required this.onChanged});

  final bool value;
  final ValueChanged<bool>? onChanged;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Switch(
      value: value,
      onChanged: onChanged,
      activeThumbColor: p.onBrand,
      activeTrackColor: p.success,
      inactiveThumbColor: p.textSecondary,
      inactiveTrackColor: p.surfaceMuted,
      trackOutlineColor: WidgetStateProperty.resolveWith(
        (states) =>
            states.contains(WidgetState.selected) ? p.success : p.textSecondary,
      ),
      trackOutlineWidth: const WidgetStatePropertyAll(1.5),
    );
  }
}
