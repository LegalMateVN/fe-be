import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/booking_slots.dart';

// The days of the booking horizon as a sideways strip (days without a
// free time greyed out), then the free start times of the chosen day.
class SlotPicker extends StatelessWidget {
  const SlotPicker({
    super.key,
    required this.days,
    required this.day,
    required this.slot,
    required this.onDay,
    required this.onSlot,
  });

  final List<BookingDay> days;
  final BookingDay day;
  final DateTime? slot;
  final ValueChanged<String> onDay;
  final ValueChanged<DateTime> onSlot;

  @override
  Widget build(BuildContext context) {
    final locale = Localizations.localeOf(context).languageCode;
    final weekday = DateFormat.E(locale);
    final date = DateFormat('dd/MM');
    final time = DateFormat.Hm(locale);
    final timeKey = DateFormat('HH:mm');
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final item in days) ...[
                if (item != days.first) const SizedBox(width: Space.xs),
                _Choice(
                  key: Key('booking.day.${item.key}'),
                  width: 64,
                  height: 56,
                  selected: item.key == day.key,
                  onTap: item.isEmpty ? null : () => onDay(item.key),
                  top: weekday.format(item.date),
                  label: date.format(item.date),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: Space.sm),
        LayoutBuilder(
          builder: (context, constraints) {
            const columns = 4;
            final width =
                (constraints.maxWidth - Space.xs * (columns - 1)) / columns;
            return Wrap(
              spacing: Space.xs,
              runSpacing: Space.xs,
              children: [
                for (final item in day.slots)
                  _Choice(
                    key: Key('booking.slot.${timeKey.format(item)}'),
                    width: width,
                    height: 40,
                    selected: slot != null && item.isAtSameMomentAs(slot!),
                    onTap: () => onSlot(item),
                    label: time.format(item),
                  ),
              ],
            );
          },
        ),
      ],
    );
  }
}

// A day or a time: outlined, filled red when chosen, faded when there is
// nothing to pick.
class _Choice extends StatelessWidget {
  const _Choice({
    super.key,
    required this.width,
    required this.height,
    required this.selected,
    required this.onTap,
    required this.label,
    this.top,
  });

  final double width;
  final double height;
  final bool selected;
  final VoidCallback? onTap;
  final String label;
  final String? top;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final theme = Theme.of(context);
    final foreground = selected ? p.onBrand : p.textPrimary;
    return Opacity(
      opacity: onTap == null ? 0.4 : 1,
      child: Material(
        color: selected ? p.brand : p.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Radii.sm),
          side: BorderSide(color: selected ? p.brand : p.border),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Container(
            width: width,
            constraints: BoxConstraints(minHeight: height),
            padding: const EdgeInsets.symmetric(vertical: 6),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (top != null)
                  Text(
                    top!,
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: selected ? p.onBrand : p.textSecondary,
                    ),
                  ),
                Text(
                  label,
                  style: theme.textTheme.labelLarge?.copyWith(
                    color: foreground,
                    fontFeatures: const [FontFeature.tabularFigures()],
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
