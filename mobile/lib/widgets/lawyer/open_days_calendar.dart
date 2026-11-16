import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/booking_slots.dart' show dayKey;

// The lawyer's day picker on "Lịch rảnh" as a real month calendar, as
// ScheduleCalendar on the web: a month at a time (only the months the
// horizon reaches), every day shown, the days of the horizon bright and
// pickable, the others greyed out; picked days filled, today marked, a
// green dot on days that already have hours, and a legend.
class OpenDaysCalendar extends StatefulWidget {
  const OpenDaysCalendar({
    super.key,
    required this.days,
    required this.picked,
    required this.withHours,
    required this.onToggle,
  });

  // The pickable days (local midnights, today first).
  final List<DateTime> days;
  // dayKeys picked.
  final Set<String> picked;
  // dayKeys that already have open hours.
  final Set<String> withHours;
  final ValueChanged<DateTime> onToggle;

  @override
  State<OpenDaysCalendar> createState() => _OpenDaysCalendarState();
}

class _OpenDaysCalendarState extends State<OpenDaysCalendar> {
  // First day of the month on show.
  late DateTime _month = _monthOf(
    widget.days.isEmpty ? DateTime.now() : widget.days.first,
  );

  static DateTime _monthOf(DateTime day) => DateTime(day.year, day.month);

  DateTime get _firstMonth =>
      _monthOf(widget.days.isEmpty ? DateTime.now() : widget.days.first);
  DateTime get _lastMonth =>
      _monthOf(widget.days.isEmpty ? DateTime.now() : widget.days.last);

  void _move(int months) =>
      setState(() => _month = DateTime(_month.year, _month.month + months));

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final title = DateFormat.yMMMM(l10n.localeName).format(_month);
    final pickable = {for (final day in widget.days) dayKey(day)};
    final today = dayKey(DateTime.now());
    // Monday first: blanks before the 1st, then every day of the month.
    final leading = _month.weekday - DateTime.monday;
    final length = DateUtils.getDaysInMonth(_month.year, _month.month);
    final weekdays = l10n.lawyerScheduleWeekHeader.split(',');
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            _MonthButton(
              key: const Key('openDays.prev'),
              icon: Icons.chevron_left_rounded,
              tooltip: l10n.lawyerSchedulePrevMonth,
              onPressed: _month.isAfter(_firstMonth) ? () => _move(-1) : null,
            ),
            Expanded(
              child: Text(
                '${title[0].toUpperCase()}${title.substring(1)}',
                key: const Key('openDays.month'),
                textAlign: TextAlign.center,
                style: theme.textTheme.titleMedium?.copyWith(color: p.brand),
              ),
            ),
            _MonthButton(
              key: const Key('openDays.next'),
              icon: Icons.chevron_right_rounded,
              tooltip: l10n.lawyerScheduleNextMonth,
              onPressed: _month.isBefore(_lastMonth) ? () => _move(1) : null,
            ),
          ],
        ),
        const SizedBox(height: Space.sm),
        Row(
          children: [
            for (final (i, label) in weekdays.indexed)
              Expanded(
                child: Text(
                  label,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.labelMedium?.copyWith(
                    // Sunday stands out, as on a wall calendar.
                    color: i == 6 ? p.brand : p.textSecondary,
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: Space.xs),
        GridView.count(
          crossAxisCount: 7,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 6,
          crossAxisSpacing: 6,
          childAspectRatio: 0.9,
          children: [
            for (var i = 0; i < leading; i++) const SizedBox.shrink(),
            for (var d = 1; d <= length; d++)
              Builder(
                builder: (context) {
                  final day = DateTime(_month.year, _month.month, d);
                  final key = dayKey(day);
                  return _DayCell(
                    key: Key('openDays.$key'),
                    day: d,
                    isToday: key == today,
                    pickable: pickable.contains(key),
                    picked: widget.picked.contains(key),
                    hasHours: widget.withHours.contains(key),
                    todayLabel: l10n.lawyerScheduleToday,
                    onTap: () => widget.onToggle(day),
                  );
                },
              ),
          ],
        ),
        const SizedBox(height: Space.sm),
        Wrap(
          spacing: Space.md,
          runSpacing: Space.xs,
          children: [
            _Legend(
              swatch: _Swatch(color: p.surface, border: p.textSecondary),
              label: l10n.lawyerScheduleLegendOpen,
            ),
            _Legend(
              swatch: _Swatch(color: p.brand, border: p.brand),
              label: l10n.lawyerScheduleLegendPicked,
            ),
            _Legend(
              swatch: _Swatch(color: p.surfaceMuted, border: p.border),
              label: l10n.lawyerScheduleLegendClosed,
            ),
            _Legend(
              swatch: Container(
                width: 8,
                height: 8,
                decoration: BoxDecoration(
                  color: p.success,
                  shape: BoxShape.circle,
                ),
              ),
              label: l10n.lawyerScheduleLegendHasHours,
            ),
          ],
        ),
      ],
    );
  }
}

class _MonthButton extends StatelessWidget {
  const _MonthButton({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onPressed,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final enabled = onPressed != null;
    return Material(
      color: enabled ? p.brand : p.surfaceMuted,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Radii.md),
      ),
      clipBehavior: Clip.antiAlias,
      child: IconButton(
        tooltip: tooltip,
        icon: Icon(icon, color: enabled ? p.onBrand : p.textSecondary),
        onPressed: onPressed,
      ),
    );
  }
}

class _DayCell extends StatelessWidget {
  const _DayCell({
    super.key,
    required this.day,
    required this.isToday,
    required this.pickable,
    required this.picked,
    required this.hasHours,
    required this.todayLabel,
    required this.onTap,
  });

  final int day;
  final bool isToday;
  final bool pickable;
  final bool picked;
  final bool hasHours;
  final String todayLabel;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final theme = Theme.of(context);
    final (background, border, foreground) = picked
        ? (p.brand, p.brand, p.onBrand)
        : pickable
        ? (p.surface, isToday ? p.brand : p.textSecondary, p.textPrimary)
        : (p.surfaceMuted, p.border, p.textSecondary.withValues(alpha: 0.6));
    return Material(
      color: background,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Radii.md),
        side: BorderSide(color: border, width: pickable || picked ? 1.2 : 1),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: pickable ? onTap : null,
        child: Stack(
          children: [
            Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    '$day',
                    style: theme.textTheme.titleSmall?.copyWith(
                      color: foreground,
                      fontWeight: pickable ? FontWeight.w700 : FontWeight.w400,
                    ),
                  ),
                  if (isToday)
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 4),
                      child: FittedBox(
                        child: Text(
                          todayLabel,
                          style: theme.textTheme.labelSmall?.copyWith(
                            color: picked ? p.onBrand : p.brand,
                            fontSize: 9,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
            if (hasHours)
              Positioned(
                top: 4,
                right: 4,
                child: Container(
                  width: 6,
                  height: 6,
                  decoration: BoxDecoration(
                    color: picked ? p.onBrand : p.success,
                    shape: BoxShape.circle,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _Swatch extends StatelessWidget {
  const _Swatch({required this.color, required this.border});

  final Color color;
  final Color border;

  @override
  Widget build(BuildContext context) => Container(
    width: 14,
    height: 14,
    decoration: BoxDecoration(
      color: color,
      border: Border.all(color: border),
      borderRadius: BorderRadius.circular(4),
    ),
  );
}

class _Legend extends StatelessWidget {
  const _Legend({required this.swatch, required this.label});

  final Widget swatch;
  final String label;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      swatch,
      const SizedBox(width: 6),
      Text(label, style: Theme.of(context).textTheme.bodySmall),
    ],
  );
}
