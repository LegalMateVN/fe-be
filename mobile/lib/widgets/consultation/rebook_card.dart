import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/booking.dart';
import '../../models/consultation.dart';
import '../../router/routes.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';
import '../ui/app_card.dart';

// "Book again" on a finished consultation, as the web's RebookCard: opens
// the lawyer's booking page with the same package and channel, so only a
// time is left to pick. The booking page re-reads the live packages and
// free times; when the backend says the lawyer can't be booked, the reason
// shows instead of the button.
class RebookCard extends StatelessWidget {
  const RebookCard({
    super.key,
    required this.lawyerSlug,
    required this.rebook,
    required this.channel,
  });

  final String lawyerSlug;
  final ConsultationRebook rebook;
  final ConsultationChannel channel;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final prefill = BookingPrefill.fromRebook(rebook, channel);
    return AppCard(
      key: const Key('consultation.rebook'),
      bordered: false,
      shadow: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(Icons.event_repeat_rounded, color: p.brand),
              const SizedBox(width: Space.xs),
              Expanded(
                child: Text(
                  l10n.consultationRebookTitle,
                  style: theme.textTheme.titleSmall,
                ),
              ),
            ],
          ),
          const SizedBox(height: Space.xs),
          Text(switch (rebook.blockedReason) {
            RebookBlock.noService => l10n.consultationRebookNoService,
            RebookBlock.lawyerUnavailable => l10n.consultationRebookUnavailable,
            null => l10n.consultationRebookHint,
          }, style: theme.textTheme.bodySmall),
          if (prefill != null) ...[
            const SizedBox(height: Space.sm),
            AppButton(
              key: const Key('consultation.rebookOpen'),
              label: l10n.consultationRebookCta,
              icon: Icons.event_available_rounded,
              variant: AppButtonVariant.brand,
              compact: true,
              onPressed: () => context.push(
                Routes.booking(lawyerSlug, query: prefill.toQuery()),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
