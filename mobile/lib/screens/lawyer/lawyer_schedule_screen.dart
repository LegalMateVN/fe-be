import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/availability.dart';
import '../../services/core/api_exception.dart';
import '../../state/availability_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/booking_slots.dart' show dayKey;
import '../../utils/open_hours.dart';
import '../../widgets/booking/booking_notice.dart';
import '../../widgets/lawyer/force_delete_window_sheet.dart';
import '../../widgets/lawyer/open_days_calendar.dart';
import '../../widgets/lawyer/open_window_chip.dart';
import '../../widgets/lawyer/time_select.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/form_banner.dart';
import '../../widgets/ui/state_views.dart';
import '../../widgets/ui/titled_card.dart';

const _defaultStart = 8 * 60;
const _defaultEnd = 12 * 60;

// The lawyer's open hours (mobile-app.md §8.3, step 8b), the web's
// /lawyer/schedule: pick days, pick a time range, open it on every picked
// day at once; then each day's windows, removable, a booked one only by
// taking its bookings back. Clients book start times inside these windows
// (phase2-data-model.md §3.1).
class LawyerScheduleScreen extends ConsumerStatefulWidget {
  const LawyerScheduleScreen({super.key});

  @override
  ConsumerState<LawyerScheduleScreen> createState() =>
      _LawyerScheduleScreenState();
}

class _LawyerScheduleScreenState extends ConsumerState<LawyerScheduleScreen> {
  // Picked days by dayKey.
  final _picked = <String, DateTime>{};
  var _start = _defaultStart;
  var _end = _defaultEnd;
  var _adding = false;
  String? _formError;
  int? _added;
  int? _deleting;
  String? _listError;
  int? _withdrawn;

  MyAvailabilityController get _controller =>
      ref.read(myAvailabilityProvider.notifier);

  void _toggleDay(DateTime day) => setState(() {
    _added = null;
    final key = dayKey(day);
    if (_picked.remove(key) == null) _picked[key] = day;
  });

  void _pickWeekdays(List<DateTime> days) => setState(() {
    _added = null;
    _picked
      ..clear()
      ..addEntries([
        for (final day in days)
          if (day.weekday <= DateTime.friday) MapEntry(dayKey(day), day),
      ]);
  });

  Future<void> _add() async {
    final l10n = AppLocalizations.of(context);
    if (_picked.isEmpty) {
      setState(() => _formError = l10n.lawyerScheduleNoDays);
      return;
    }
    if (_end <= _start) {
      setState(() => _formError = l10n.lawyerScheduleRangeError);
      return;
    }
    final count = _picked.length;
    setState(() {
      _adding = true;
      _formError = null;
      _added = null;
    });
    try {
      await _controller.add(_picked.values, _start, _end);
      if (mounted) {
        setState(() {
          _added = count;
          _picked.clear();
        });
      }
    } on ApiException catch (error) {
      if (mounted) {
        setState(
          () => _formError = error.message ?? l10n.lawyerScheduleSaveError,
        );
      }
    } finally {
      if (mounted) setState(() => _adding = false);
    }
  }

  Future<void> _delete(MyAvailabilityWindow window) async {
    final l10n = AppLocalizations.of(context);
    setState(() {
      _listError = null;
      _withdrawn = null;
    });
    if (window.isBooked) {
      final removed = await ForceDeleteWindowSheet.show(context, ref, window);
      if (removed && mounted) {
        setState(() => _withdrawn = window.booked.length);
      }
      return;
    }
    setState(() => _deleting = window.id);
    try {
      await _controller.delete(window.id);
    } on ApiException catch (error) {
      if (mounted) {
        setState(
          () => _listError = error.message ?? l10n.lawyerScheduleDeleteError,
        );
      }
    } finally {
      if (mounted) setState(() => _deleting = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final availability = ref.watch(myAvailabilityProvider);
    final data = availability.value;
    return DetailScaffold(
      title: l10n.lawyerScheduleTitle,
      body: data == null
          ? availability.hasError
                ? ErrorState(
                    error: availability.error,
                    fallback: l10n.lawyerScheduleLoadError,
                    onRetry: () => ref.invalidate(myAvailabilityProvider),
                  )
                : const LoadingView()
          : RefreshIndicator(
              onRefresh: () => ref.refresh(myAvailabilityProvider.future),
              child: ListView(
                key: const Key('schedule.list'),
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(
                  Space.page,
                  Space.md,
                  Space.page,
                  Space.xl,
                ),
                children: [
                  Text(
                    l10n.lawyerScheduleSubtitle,
                    style: Theme.of(context).textTheme.bodyMedium,
                  ),
                  const SizedBox(height: Space.md),
                  if (!data.isListed) ...[
                    BookingNotice(
                      message: l10n.lawyerScheduleNotListed,
                      tone: NoticeTone.warning,
                    ),
                    const SizedBox(height: Space.md),
                  ],
                  _addCard(context, data),
                  const SizedBox(height: Space.md),
                  _daysCard(context, data),
                ],
              ),
            ),
    );
  }

  Widget _addCard(BuildContext context, MyAvailability data) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final days = horizonDays(data.scheduleHorizonDays);
    final options = timeOptions(data.slotStepMinutes);
    final withHours = groupByDay(data.windows, (w) => w.startAt).keys.toSet();
    return TitledCard(
      key: const Key('schedule.add'),
      title: l10n.lawyerScheduleAddTitle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            l10n.lawyerScheduleRules(
              data.slotStepMinutes,
              data.scheduleHorizonDays,
            ),
            style: theme.textTheme.bodySmall,
          ),
          const SizedBox(height: Space.sm),
          // The two shortcuts move under the label on a narrow phone.
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: Space.xs,
            children: [
              Text(
                l10n.lawyerSchedulePickDays,
                style: theme.textTheme.titleSmall,
              ),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextButton(
                    key: const Key('schedule.weekdays'),
                    onPressed: () => _pickWeekdays(days),
                    child: Text(l10n.lawyerScheduleWeekdays),
                  ),
                  TextButton(
                    key: const Key('schedule.clear'),
                    onPressed: _picked.isEmpty
                        ? null
                        : () => setState(_picked.clear),
                    child: Text(l10n.lawyerScheduleClearDays),
                  ),
                ],
              ),
            ],
          ),
          OpenDaysCalendar(
            days: days,
            picked: _picked.keys.toSet(),
            withHours: withHours,
            onToggle: _toggleDay,
          ),
          const SizedBox(height: Space.xs),
          Text(
            l10n.lawyerSchedulePickDaysHint,
            style: theme.textTheme.bodySmall,
          ),
          const SizedBox(height: Space.md),
          Row(
            children: [
              Expanded(
                child: TimeSelect(
                  key: const Key('schedule.from'),
                  label: l10n.lawyerScheduleFrom,
                  value: _start,
                  options: options.sublist(0, options.length - 1),
                  onChanged: (value) => setState(() {
                    _start = value;
                    if (_end <= value) _end = (value + 4 * 60).clamp(0, 1440);
                  }),
                ),
              ),
              const SizedBox(width: Space.sm),
              Expanded(
                child: TimeSelect(
                  key: const Key('schedule.to'),
                  label: l10n.lawyerScheduleTo,
                  value: _end,
                  options: [
                    for (final option in options)
                      if (option > _start) option,
                  ],
                  onChanged: (value) => setState(() => _end = value),
                ),
              ),
            ],
          ),
          const SizedBox(height: Space.md),
          AppButton(
            key: const Key('schedule.submit'),
            label: _picked.length > 1
                ? l10n.lawyerScheduleAddMany(_picked.length)
                : l10n.lawyerScheduleAddOne,
            icon: Icons.event_available_rounded,
            variant: AppButtonVariant.brand,
            loading: _adding,
            onPressed: _add,
          ),
          if (_formError != null) ...[
            const SizedBox(height: Space.sm),
            FormBanner.error(_formError!),
          ],
          if (_added != null) ...[
            const SizedBox(height: Space.sm),
            Row(
              children: [
                Icon(Icons.check_circle_outline, color: p.success, size: 18),
                const SizedBox(width: Space.xs),
                Expanded(
                  child: Text(
                    l10n.lawyerScheduleAdded(_added!),
                    key: const Key('schedule.added'),
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: p.success,
                    ),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _daysCard(BuildContext context, MyAvailability data) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final days = horizonDays(data.scheduleHorizonDays);
    final byDay = groupByDay(data.windows, (w) => w.startAt);
    final dayFormat = DateFormat('EEEE, dd/MM', l10n.localeName);
    return TitledCard(
      key: const Key('schedule.days'),
      title: l10n.lawyerScheduleUpcoming,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (_listError != null) ...[
            FormBanner.error(_listError!),
            const SizedBox(height: Space.sm),
          ],
          if (_withdrawn != null) ...[
            FormBanner.success(l10n.lawyerScheduleForceDone(_withdrawn!)),
            const SizedBox(height: Space.sm),
          ],
          if (data.windows.isEmpty)
            Text(
              l10n.lawyerScheduleEmpty(data.scheduleHorizonDays),
              key: const Key('schedule.empty'),
              style: theme.textTheme.bodyMedium,
            )
          else
            for (final (i, day) in days.indexed) ...[
              if (i > 0) Divider(height: Space.lg, color: p.border),
              Builder(
                builder: (context) {
                  final windows = byDay[dayKey(day)] ?? const [];
                  final title = dayFormat.format(day);
                  return Column(
                    key: Key('schedule.day.${dayKey(day)}'),
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${title[0].toUpperCase()}${title.substring(1)}',
                        style: theme.textTheme.titleSmall?.copyWith(
                          color: windows.isEmpty ? p.textSecondary : null,
                        ),
                      ),
                      const SizedBox(height: Space.xs),
                      if (windows.isEmpty)
                        Text(
                          l10n.lawyerScheduleDayEmpty,
                          style: theme.textTheme.bodySmall,
                        )
                      else
                        Wrap(
                          spacing: Space.xs,
                          runSpacing: Space.xs,
                          children: [
                            for (final window in windows)
                              OpenWindowChip(
                                window: window,
                                deleting: _deleting == window.id,
                                onDelete: _deleting == null
                                    ? () => _delete(window)
                                    : null,
                              ),
                          ],
                        ),
                    ],
                  );
                },
              ),
            ],
        ],
      ),
    );
  }
}
