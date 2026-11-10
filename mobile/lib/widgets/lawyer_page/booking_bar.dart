import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';
import '../ui/dialogs.dart';

// The profile's pinned bar: the lowest price and "Book". Booking in the app
// comes with the next step of the plan (mobile-app.md §9, step 4); until
// then the button says so.
class BookingBar extends StatelessWidget {
  const BookingBar({super.key, required this.lawyer});

  final LawyerProfile lawyer;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    return Row(
      children: [
        if (lawyer.priceFrom != null) ...[
          Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(l10n.priceFromLabel, style: theme.textTheme.bodySmall),
              Text(
                formatVnd(lawyer.priceFrom!, l10n.localeName),
                style: theme.textTheme.titleLarge?.copyWith(
                  color: context.palette.brand,
                ),
              ),
            ],
          ),
          const SizedBox(width: Space.md),
        ],
        Expanded(
          child: AppButton(
            key: const Key('profile.book'),
            label: l10n.bookConsultation,
            icon: Icons.event_available_rounded,
            variant: AppButtonVariant.brand,
            onPressed: () => showToast(context, l10n.bookingComingSoon),
          ),
        ),
      ],
    );
  }
}
