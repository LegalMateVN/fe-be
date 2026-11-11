import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../router/routes.dart';
import '../../state/booking_state.dart';
import '../ui/app_button.dart';
import 'booking_confirm_sheet.dart';

// "Send" pinned under the booking form: opens the confirmation, then the
// consultation it booked when asked to (always for an instant request).
class BookingSubmitBar extends ConsumerWidget {
  const BookingSubmitBar({
    super.key,
    required this.bookingKey,
    required this.view,
    required this.lawyerName,
  });

  final BookingKey bookingKey;
  final BookingView view;
  final String lawyerName;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final instant =
        ref.watch(bookingProvider(bookingKey)).mode == ConsultationMode.instant;
    return AppButton(
      key: const Key('booking.submit'),
      label: instant ? l10n.bookingSubmitInstant : l10n.bookingSubmitScheduled,
      icon: instant ? Icons.bolt_rounded : Icons.event_available_rounded,
      variant: AppButtonVariant.brand,
      onPressed: view.canSubmit
          ? () async {
              final booked = await BookingConfirmSheet.show(
                context,
                bookingKey: bookingKey,
                view: view,
                lawyerName: lawyerName,
              );
              if (booked != null && context.mounted) {
                context.push(Routes.consultation(booked.slug));
              }
            }
          : null,
    );
  }
}
