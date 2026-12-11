import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';

// The confirmation sheet once a scheduled booking is sent: by when the
// lawyer answers, what is held, and the way to the new booking.
class BookingSentView extends StatelessWidget {
  const BookingSentView({
    super.key,
    required this.booked,
    required this.lawyerName,
    required this.onView,
    required this.onClose,
  });

  final ClientConsultation booked;
  final String lawyerName;
  final VoidCallback onView;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    return Column(
      key: const Key('booking.sent'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        CircleAvatar(
          radius: 28,
          backgroundColor: p.successSoft,
          child: Icon(Icons.check_rounded, color: p.success, size: 30),
        ),
        const SizedBox(height: Space.sm),
        Text(
          l10n.bookingSuccessTitle,
          textAlign: TextAlign.center,
          style: theme.textTheme.headlineSmall,
        ),
        const SizedBox(height: Space.xs),
        Text(
          l10n.bookingSuccessBody(
            booked.lawyer.name ?? lawyerName,
            formatDateTime(booked.respondBy),
            formatVnd(booked.paidAmount, l10n.localeName),
          ),
          textAlign: TextAlign.center,
          style: theme.textTheme.bodyMedium,
        ),
        const SizedBox(height: Space.lg),
        AppButton(
          key: const Key('booking.viewConsultation'),
          label: l10n.bookingViewConsultation,
          icon: Icons.event_note_outlined,
          onPressed: onView,
        ),
        const SizedBox(height: Space.xs),
        AppButton(
          label: l10n.bookingClose,
          variant: AppButtonVariant.ghost,
          onPressed: onClose,
        ),
      ],
    );
  }
}
