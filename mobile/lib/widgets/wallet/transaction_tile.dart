import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../l10n/wallet_labels.dart';
import '../../models/wallet.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/status_pill.dart';

// One ledger row: an in/out arrow, what it was, its note and time, the
// signed amount and the balance it left.
class TransactionTile extends StatelessWidget {
  const TransactionTile({super.key, required this.transaction});

  final WalletTransaction transaction;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final t = transaction;
    String vnd(int v) => formatVnd(v, l10n.localeName);
    return Padding(
      key: Key('transaction.${t.id}'),
      padding: const EdgeInsets.symmetric(
        horizontal: Space.page,
        vertical: Space.sm,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(Space.xs),
            decoration: BoxDecoration(
              color: t.isCredit ? p.successSoft : p.surfaceMuted,
              shape: BoxShape.circle,
            ),
            child: Icon(
              t.isCredit ? Icons.south_west_rounded : Icons.north_east_rounded,
              size: 20,
              color: t.isCredit ? p.success : p.textSecondary,
            ),
          ),
          const SizedBox(width: Space.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: Space.xs,
                  runSpacing: Space.xxs,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(
                      l10n.transactionLabel(t.type),
                      style: theme.textTheme.titleSmall,
                    ),
                    if (t.isPending)
                      StatusPill(
                        label: l10n.walletPendingBadge,
                        tone: StatusTone.warning,
                      ),
                  ],
                ),
                if (t.note != null && t.note!.isNotEmpty)
                  Text(t.note!, style: theme.textTheme.bodySmall),
                Text(
                  formatDateTime(t.createdAt),
                  style: theme.textTheme.bodySmall,
                ),
              ],
            ),
          ),
          const SizedBox(width: Space.sm),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                '${t.isCredit ? '+' : '−'}${vnd(t.amount)}',
                style: theme.textTheme.titleSmall?.copyWith(
                  color: t.isCredit ? p.success : p.textPrimary,
                ),
              ),
              Text(
                t.isPending
                    ? l10n.walletPendingAfter(vnd(t.balanceAfter))
                    : l10n.walletBalanceAfter(vnd(t.balanceAfter)),
                style: theme.textTheme.bodySmall,
              ),
            ],
          ),
        ],
      ),
    );
  }
}
