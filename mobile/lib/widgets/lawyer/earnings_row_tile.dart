import 'package:flutter/material.dart';

import '../../l10n/earnings_labels.dart';
import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart' show SettlementStatus;
import '../../models/earnings.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../../utils/new_lawyer_fee.dart';
import '../ui/app_card.dart';
import '../ui/status_pill.dart';

// One consultation of the Earnings tab, as a row of the web's list: the
// service, the client and the date, what the lawyer earns (price and fee
// under it), and where that money sits; a released one says when it
// reaches the wallet.
class EarningsRowTile extends StatelessWidget {
  const EarningsRowTile({super.key, required this.row, required this.onTap});

  final EarningsRow row;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    String vnd(int amount) => formatVnd(amount, l10n.localeName);
    final settleAt = row.settlementStatus == SettlementStatus.released
        ? row.settleAt
        : null;
    return AppCard(
      key: Key('earnings.row.${row.consultationSlug}'),
      onTap: onTap,
      bordered: false,
      shadow: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      row.serviceName,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.titleSmall,
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${row.clientName ?? l10n.consultationDeletedAccount}'
                      ' · ${formatDateTime(row.startAt)}',
                      // A long name wraps rather than cutting the date.
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.bodySmall,
                    ),
                  ],
                ),
              ),
              const SizedBox(width: Space.sm),
              Text(
                vnd(row.lawyerEarning),
                style: theme.textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: Space.xs),
          Text(
            '${l10n.lawyerEarningsBreakdown(vnd(row.price), vnd(row.platformFee))}'
            ' (${feeLabel(l10n, row.platformFeePercent, row.standardFeePercent, row.feePromotionName)})',
            key: Key('earnings.row.${row.consultationSlug}.fee'),
            style: theme.textTheme.bodySmall,
          ),
          const SizedBox(height: Space.xs),
          Wrap(
            spacing: Space.xs,
            runSpacing: Space.xxs,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              StatusPill(
                key: Key('earnings.row.${row.consultationSlug}.state'),
                label: l10n.settlementLabel(row.settlementStatus),
                tone: switch (row.settlementStatus) {
                  SettlementStatus.settled => StatusTone.success,
                  SettlementStatus.released => StatusTone.warning,
                  _ => StatusTone.neutral,
                },
              ),
              if (settleAt != null)
                Text(
                  l10n.lawyerEarningsSettleOn(formatDateTime(settleAt)),
                  style: theme.textTheme.bodySmall,
                ),
            ],
          ),
        ],
      ),
    );
  }
}
