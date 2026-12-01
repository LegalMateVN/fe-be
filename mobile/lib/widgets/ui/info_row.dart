import 'package:flutter/material.dart';

import '../../theme/tokens/dimens.dart';

// "Label ........ value" inside a card; hidden when there is no value.
class InfoRow extends StatelessWidget {
  const InfoRow({
    super.key,
    required this.label,
    required this.value,
    this.icon,
    this.valueLeading,
  });

  final String label;
  final String? value;
  final IconData? icon;
  // A small mark before the value (the gateway's logo before its name).
  final Widget? valueLeading;

  @override
  Widget build(BuildContext context) {
    if (value == null || value!.isEmpty) return const SizedBox.shrink();
    final theme = Theme.of(context);
    final valueText = Text(
      value!,
      textAlign: TextAlign.end,
      style: theme.textTheme.titleSmall,
    );
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 20, color: theme.colorScheme.onSurfaceVariant),
            const SizedBox(width: Space.sm),
          ],
          Expanded(
            flex: 5,
            child: Text(
              label,
              style: theme.textTheme.bodyMedium?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
          ),
          const SizedBox(width: Space.sm),
          Expanded(
            flex: 7,
            child: valueLeading == null
                ? valueText
                : Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      valueLeading!,
                      const SizedBox(width: Space.xs),
                      Flexible(child: valueText),
                    ],
                  ),
          ),
        ],
      ),
    );
  }
}
