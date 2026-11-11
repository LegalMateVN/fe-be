import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/booking_state.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';
import '../ui/state_views.dart';
import 'booking_notice.dart';
import 'slot_picker.dart';

// Step 2 of a scheduled booking: the free times of the chosen service,
// with their loading, error and "nothing free" states.
class BookingTimeStep extends ConsumerWidget {
  const BookingTimeStep({
    super.key,
    required this.bookingKey,
    required this.view,
  });

  final BookingKey bookingKey;
  final BookingView view;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final availability = ref.watch(lawyerAvailabilityProvider(bookingKey.slug));
    final controller = ref.read(bookingProvider(bookingKey).notifier);
    final day = view.day;
    if (!availability.hasValue) {
      if (!availability.hasError) return const LoadingView(compact: true);
      return Row(
        children: [
          Expanded(child: Text(l10n.bookingAvailabilityError)),
          AppButton(
            label: l10n.retry,
            variant: AppButtonVariant.outline,
            compact: true,
            expand: false,
            onPressed: () =>
                ref.invalidate(lawyerAvailabilityProvider(bookingKey.slug)),
          ),
        ],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (view.prefillSlotGone) ...[
          BookingNotice(
            key: const Key('booking.prefillGone'),
            message: l10n.bookingPrefillSlotGone,
            tone: NoticeTone.warning,
          ),
          const SizedBox(height: Space.sm),
        ],
        if (day == null)
          Text(
            l10n.bookingNoSlots(view.rules!.scheduleHorizonDays),
            key: const Key('booking.noSlots'),
            style: Theme.of(context).textTheme.bodySmall,
          )
        else
          SlotPicker(
            days: view.days,
            day: day,
            slot: view.slot,
            onDay: controller.pickDay,
            onSlot: controller.pickSlot,
          ),
      ],
    );
  }
}
