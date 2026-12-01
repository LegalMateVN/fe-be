import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../l10n/wallet_labels.dart';
import '../../models/topup.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';
import 'provider_logo.dart';

// A top-up started but not paid yet (typically the user closed the
// gateway's page): finish it or cancel it instead of starting over.
class PendingTopupBanner extends StatelessWidget {
  const PendingTopupBanner({
    super.key,
    required this.order,
    required this.onResume,
    required this.onCancel,
  });

  final TopupOrder order;
  final VoidCallback onResume;
  final VoidCallback onCancel;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    return Container(
      key: const Key('topup.pendingBanner'),
      padding: const EdgeInsets.all(Space.md),
      decoration: BoxDecoration(color: p.warningSoft, borderRadius: Radii.card),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ProviderLogo(provider: order.provider, size: 28),
              const SizedBox(width: Space.sm),
              Expanded(
                child: Text(
                  l10n.topupPendingBanner(
                    formatVnd(order.amount, l10n.localeName),
                    l10n.providerLabel(order.provider),
                  ),
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
              ),
            ],
          ),
          const SizedBox(height: Space.sm),
          Row(
            children: [
              Expanded(
                child: AppButton(
                  key: const Key('topup.resume'),
                  label: l10n.topupReopenCheckout,
                  icon: Icons.open_in_new_rounded,
                  compact: true,
                  onPressed: onResume,
                ),
              ),
              const SizedBox(width: Space.xs),
              Expanded(
                child: AppButton(
                  key: const Key('topup.cancelPending'),
                  label: l10n.topupCancelOrder,
                  variant: AppButtonVariant.outline,
                  compact: true,
                  onPressed: onCancel,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
