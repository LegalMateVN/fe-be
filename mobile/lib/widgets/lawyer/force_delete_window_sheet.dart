import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/availability.dart';
import '../../state/availability_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../booking/booking_notice.dart';
import '../consultation/consultation_status_pill.dart';
import '../consultation/reason_sheet.dart';

// Removing a window that has bookings, as ForceDeleteDialog on the web:
// lists them, says what happens to each (requests rejected, accepted
// bookings cancelled, clients refunded in full) and asks for the reason
// the clients will read. Locked while one can't be taken back any more —
// the backend checks again. True once removed.
abstract final class ForceDeleteWindowSheet {
  static Future<bool> show(
    BuildContext context,
    WidgetRef ref,
    MyAvailabilityWindow window,
  ) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final time = DateFormat.Hm(l10n.localeName);
    final day = DateFormat('EEEE, dd/MM', l10n.localeName);
    String range(DateTime start, DateTime end) =>
        '${time.format(start)} – ${time.format(end)}';
    final count = window.booked.length;
    return ReasonSheet(
      title: l10n.lawyerScheduleForceTitle,
      description: l10n.lawyerScheduleForceDescription(
        '${day.format(window.startAt)}, ${range(window.startAt, window.endAt)}',
        count,
      ),
      reasonLabel: l10n.lawyerScheduleForceReason,
      requiredMessage: l10n.lawyerConsultationReasonMissing,
      confirmLabel: l10n.lawyerScheduleForceConfirm(count),
      errorFallback: l10n.lawyerScheduleDeleteError,
      confirmKey: const Key('forceDelete.confirm'),
      confirmEnabled: !window.isLocked,
      onConfirm: (reason) => ref
          .read(myAvailabilityProvider.notifier)
          .forceDelete(window.id, reason: reason),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            key: const Key('forceDelete.bookings'),
            decoration: BoxDecoration(
              border: Border.all(color: p.border),
              borderRadius: BorderRadius.circular(Radii.md),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (final (i, booking) in window.booked.indexed) ...[
                  if (i > 0) Divider(height: 1, color: p.border),
                  Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: Space.sm,
                      vertical: Space.xs,
                    ),
                    child: Wrap(
                      spacing: Space.xs,
                      runSpacing: 4,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        Text(
                          range(booking.startAt, booking.endAt),
                          style: theme.textTheme.titleSmall,
                        ),
                        ConsultationStatusPill(status: booking.status),
                        if (!booking.withdrawable)
                          Text(
                            l10n.lawyerScheduleForceItemLocked,
                            style: theme.textTheme.bodySmall?.copyWith(
                              color: p.brand,
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (window.isLocked) ...[
            const SizedBox(height: Space.sm),
            BookingNotice(
              key: const Key('forceDelete.locked'),
              message: l10n.lawyerScheduleForceLocked,
              tone: NoticeTone.warning,
            ),
          ],
        ],
      ),
    ).show(context);
  }
}
