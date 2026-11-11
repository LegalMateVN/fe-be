import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/account.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/stat_card.dart';

// The available balance, and for a lawyer (or anyone who has some) the
// earnings still in the dispute window, as the web's two balance cards.
class WalletBalances extends StatelessWidget {
  const WalletBalances({
    super.key,
    required this.summary,
    required this.showPending,
  });

  // Null while loading.
  final WalletSummary? summary;
  final bool showPending;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    String amount(int? value) =>
        value == null ? '—' : formatVnd(value, l10n.localeName);
    final available = StatCard(
      key: const Key('wallet.balance'),
      icon: Icons.account_balance_wallet_rounded,
      label: l10n.walletAvailable,
      value: amount(summary?.balance),
    );
    final pending = StatCard(
      key: const Key('wallet.pending'),
      icon: Icons.schedule_rounded,
      label: l10n.walletPending,
      value: amount(summary?.pendingBalance),
      color: p.warning,
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (showPending)
          Row(
            children: [
              Expanded(child: available),
              const SizedBox(width: Space.sm),
              Expanded(child: pending),
            ],
          )
        else
          available,
        const SizedBox(height: Space.xs),
        Text(l10n.walletAvailableHint, style: theme.textTheme.bodySmall),
        if (showPending)
          Text(l10n.walletPendingHint, style: theme.textTheme.bodySmall),
      ],
    );
  }
}
