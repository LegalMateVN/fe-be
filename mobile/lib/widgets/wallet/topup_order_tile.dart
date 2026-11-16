import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../l10n/wallet_labels.dart';
import '../../models/topup.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import 'provider_logo.dart';
import 'topup_status_pill.dart';

// A past top-up: amount, gateway, when, its status; opens its result.
class TopupOrderTile extends StatelessWidget {
  const TopupOrderTile({super.key, required this.order, required this.onTap});

  final TopupOrder order;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    return InkWell(
      key: Key('topup.order.${order.orderCode}'),
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: Space.md,
          vertical: Space.sm,
        ),
        child: Row(
          children: [
            ProviderLogo(provider: order.provider),
            const SizedBox(width: Space.sm),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    formatVnd(order.amount, l10n.localeName),
                    style: theme.textTheme.titleSmall,
                  ),
                  Text(
                    '${l10n.providerLabel(order.provider)} · '
                    '${formatDateTime(order.createdAt)}',
                    style: theme.textTheme.bodySmall,
                  ),
                ],
              ),
            ),
            TopupStatusPill(status: order.status),
            Icon(
              Icons.chevron_right_rounded,
              color: context.palette.textSecondary,
            ),
          ],
        ),
      ),
    );
  }
}
