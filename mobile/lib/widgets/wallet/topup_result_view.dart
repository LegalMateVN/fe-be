import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../l10n/wallet_labels.dart';
import '../../models/topup.dart';
import '../../state/wallet_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';
import '../ui/app_card.dart';
import '../ui/info_row.dart';
import 'provider_logo.dart';

// What became of one top-up, as the web's result page: paid, still being
// confirmed (spinner while polling, "check again" after), declined by the
// gateway but payable again, or over unpaid; then the order's details.
class TopupResultView extends StatelessWidget {
  const TopupResultView({
    super.key,
    required this.state,
    required this.onReopen,
    required this.onRefresh,
    required this.onCancel,
  });

  final TopupResultState state;
  final VoidCallback onReopen;
  final VoidCallback onRefresh;
  final VoidCallback onCancel;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final order = state.order!;

    final (Widget icon, String title, String hint) = switch (order.status) {
      TopupStatus.paid => (
        Icon(Icons.check_circle_rounded, size: 64, color: p.success),
        l10n.topupPaidTitle,
        l10n.topupPaidHint,
      ),
      TopupStatus.pending when state.attemptFailed && !state.polling => (
        Icon(Icons.cancel_rounded, size: 64, color: p.textSecondary),
        l10n.topupAttemptFailedTitle,
        l10n.topupAttemptFailedHint,
      ),
      TopupStatus.pending => (
        state.polling
            ? const SizedBox.square(
                dimension: 56,
                child: CircularProgressIndicator(strokeWidth: 3),
              )
            : Icon(Icons.schedule_rounded, size: 64, color: p.warning),
        l10n.topupPendingTitle,
        state.polling ? l10n.topupPendingHint : l10n.topupPendingSlowHint,
      ),
      TopupStatus.cancelled => (
        Icon(Icons.cancel_rounded, size: 64, color: p.textSecondary),
        l10n.topupCancelledTitle,
        l10n.topupNotChargedHint,
      ),
      TopupStatus.expired => (
        Icon(Icons.cancel_rounded, size: 64, color: p.textSecondary),
        l10n.topupExpiredTitle,
        l10n.topupNotChargedHint,
      ),
      TopupStatus.failed => (
        Icon(Icons.cancel_rounded, size: 64, color: p.textSecondary),
        l10n.topupFailedTitle,
        l10n.topupNotChargedHint,
      ),
    };

    final pending = order.status == TopupStatus.pending;
    return Column(
      key: Key('topup.result.${order.status.name}'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AppCard(
          bordered: false,
          shadow: true,
          padding: const EdgeInsets.all(Space.xl),
          child: Column(
            children: [
              icon,
              const SizedBox(height: Space.md),
              Text(
                title,
                textAlign: TextAlign.center,
                style: theme.textTheme.headlineSmall,
              ),
              const SizedBox(height: Space.xs),
              Text(
                hint,
                textAlign: TextAlign.center,
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: p.textSecondary,
                ),
              ),
              if (pending) ...[
                const SizedBox(height: Space.md),
                if (order.checkoutUrl != null)
                  AppButton(
                    key: const Key('topup.reopen'),
                    label: l10n.topupReopenCheckout,
                    icon: Icons.open_in_new_rounded,
                    variant: AppButtonVariant.outline,
                    compact: true,
                    onPressed: onReopen,
                  ),
                if (!state.polling) ...[
                  const SizedBox(height: Space.xs),
                  AppButton(
                    key: const Key('topup.refresh'),
                    label: l10n.topupRefresh,
                    icon: Icons.refresh_rounded,
                    variant: AppButtonVariant.outline,
                    compact: true,
                    onPressed: onRefresh,
                  ),
                ],
                const SizedBox(height: Space.xs),
                AppButton(
                  key: const Key('topup.cancel'),
                  label: l10n.topupCancelOrder,
                  variant: AppButtonVariant.ghost,
                  compact: true,
                  onPressed: onCancel,
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: Space.md),
        AppCard(
          bordered: false,
          shadow: true,
          child: Column(
            children: [
              InfoRow(
                label: l10n.topupAmountLabel,
                value: formatVnd(order.amount, l10n.localeName),
              ),
              InfoRow(
                label: l10n.topupMethodLabel,
                value: l10n.providerLabel(order.provider),
                valueLeading: ProviderLogo(provider: order.provider, size: 24),
              ),
              InfoRow(label: l10n.topupOrderCode, value: '${order.orderCode}'),
              InfoRow(
                label: l10n.topupCreatedAt,
                value: formatDateTime(order.createdAt),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
