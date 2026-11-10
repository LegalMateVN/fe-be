import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/chat.dart';
import '../../router/routes.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';
import '../ui/app_card.dart';
import '../ui/info_row.dart';

// The booking the assistant filled in. Booking itself comes with step 4 of
// the plan, so the card opens the lawyer's profile for now.
class BookingDraftCard extends StatelessWidget {
  const BookingDraftCard({super.key, required this.draft});

  final BookingDraft draft;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final when = draft.instant
        ? l10n.draftInstant
        : draft.startAt == null
        ? null
        : formatDateTime(draft.startAt!);
    return AppCard(
      key: const Key('answer.bookingDraft'),
      color: p.brandSoft,
      bordered: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(Icons.edit_calendar_rounded, color: p.brand),
              const SizedBox(width: Space.xs),
              Text(
                l10n.draftTitle,
                style: Theme.of(context).textTheme.titleSmall,
              ),
            ],
          ),
          const SizedBox(height: Space.xs),
          InfoRow(label: l10n.tabLawyers, value: draft.lawyerName),
          InfoRow(label: l10n.draftService, value: draft.serviceName),
          InfoRow(
            label: l10n.draftDuration,
            value: l10n.minutes(draft.durationMinutes),
          ),
          InfoRow(
            label: l10n.draftPrice,
            value: formatVnd(draft.price, l10n.localeName),
          ),
          InfoRow(label: l10n.draftTime, value: when),
          const SizedBox(height: Space.sm),
          AppButton(
            label: l10n.draftOpenProfile,
            compact: true,
            onPressed: () =>
                context.push(Routes.lawyerProfile(draft.lawyerSlug)),
          ),
        ],
      ),
    );
  }
}
