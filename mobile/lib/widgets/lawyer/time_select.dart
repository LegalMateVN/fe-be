import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/open_hours.dart';

// A time of day on the step grid (minutes since midnight), picked from a
// sheet, as TimeSelect on the web's /lawyer/schedule.
class TimeSelect extends StatelessWidget {
  const TimeSelect({
    super.key,
    required this.label,
    required this.value,
    required this.options,
    required this.onChanged,
  });

  final String label;
  final int value;
  final List<int> options;
  final ValueChanged<int> onChanged;

  Future<void> _pick(BuildContext context) async {
    final p = context.palette;
    final picked = await showModalBottomSheet<int>(
      context: context,
      useRootNavigator: true,
      builder: (context) => SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxHeight: MediaQuery.sizeOf(context).height * 0.6,
          ),
          child: ListView(
            shrinkWrap: true,
            // Opens on the current value.
            controller: ScrollController(
              initialScrollOffset:
                  (options.indexOf(value).clamp(0, options.length) * 48.0 - 96)
                      .clamp(0, double.infinity),
            ),
            children: [
              for (final option in options)
                ListTile(
                  key: Key('timeSelect.${formatMinutes(option)}'),
                  dense: true,
                  title: Text(
                    formatMinutes(option),
                    style: const TextStyle(
                      fontFeatures: [FontFeature.tabularFigures()],
                    ),
                  ),
                  trailing: option == value
                      ? Icon(Icons.check_rounded, color: p.brand)
                      : null,
                  onTap: () => Navigator.pop(context, option),
                ),
            ],
          ),
        ),
      ),
    );
    if (picked != null) onChanged(picked);
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: theme.textTheme.bodySmall),
        const SizedBox(height: 4),
        Material(
          color: p.surface,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(Radii.md),
            side: BorderSide(color: p.border),
          ),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: () => _pick(context),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: Space.sm,
                vertical: Space.sm,
              ),
              child: Row(
                children: [
                  Icon(Icons.schedule_rounded, size: 18, color: p.brand),
                  const SizedBox(width: Space.xs),
                  Expanded(
                    child: Text(
                      formatMinutes(value),
                      style: theme.textTheme.titleSmall?.copyWith(
                        fontFeatures: const [FontFeature.tabularFigures()],
                      ),
                    ),
                  ),
                  Icon(Icons.expand_more_rounded, color: p.textSecondary),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}
