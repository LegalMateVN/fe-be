import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/earnings.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';
import '../ui/app_card.dart';
import '../ui/stat_card.dart';

// The top of the Earnings tab, the four tiles of the web's earnings page:
// what can be withdrawn (with the Withdraw button), what still waits out
// the dispute window and when the next one arrives, the total earned and
// the platform fee paid, then what running consultations would pay.
// Shows dashes until the summary arrives.
class EarningsSummaryPanel extends StatelessWidget {
  const EarningsSummaryPanel({
    super.key,
    required this.summary,
    required this.onWithdraw,
  });

  final EarningsSummary? summary;
  final VoidCallback onWithdraw;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final s = summary;
    final next = s?.nextSettleAt;
    String money(int? amount) =>
        amount == null ? '—' : formatVnd(amount, l10n.localeName);
    return Column(
      key: const Key('earnings.summary'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        StatCardRow(
          cards: [
            StatCard(
              key: const Key('earnings.available'),
              icon: Icons.account_balance_wallet_rounded,
              label: l10n.lawyerEarningsAvailable,
              value: money(s?.available),
            ),
            StatCard(
              key: const Key('earnings.pending'),
              icon: Icons.schedule_rounded,
              label: l10n.lawyerEarningsPending,
              value: money(s?.pending),
              color: p.warning,
            ),
          ],
        ),
        const SizedBox(height: Space.xs),
        Text(
          next == null
              ? l10n.lawyerEarningsPendingHint
              : l10n.lawyerEarningsPendingNext(formatDateTime(next)),
          key: const Key('earnings.pendingHint'),
          style: theme.textTheme.bodySmall,
        ),
        const SizedBox(height: Space.md),
        AppButton(
          key: const Key('earnings.withdraw'),
          label: l10n.walletWithdrawCta,
          icon: Icons.payments_outlined,
          variant: AppButtonVariant.outline,
          onPressed: onWithdraw,
        ),
        const SizedBox(height: Space.md),
        AppCard(
          bordered: false,
          shadow: true,
          child: Column(
            children: [
              _Total(
                key: const Key('earnings.total'),
                icon: Icons.savings_outlined,
                label: l10n.lawyerEarningsTotalEarned,
                hint: l10n.lawyerEarningsTotalEarnedHint(
                  s?.completedCount ?? 0,
                ),
                value: money(s?.totalEarned),
              ),
              const Divider(height: Space.lg),
              _Total(
                key: const Key('earnings.fee'),
                icon: Icons.receipt_long_outlined,
                label: l10n.lawyerEarningsTotalFee,
                hint: l10n.lawyerEarningsTotalFeeHint,
                value: money(s?.totalFee),
              ),
            ],
          ),
        ),
        if (s != null && s.upcomingCount > 0) ...[
          const SizedBox(height: Space.sm),
          Text(
            l10n.lawyerEarningsUpcoming(
              s.upcomingCount,
              money(s.upcomingEarning),
            ),
            key: const Key('earnings.upcoming'),
            style: theme.textTheme.bodySmall,
          ),
        ],
      ],
    );
  }
}

// "Earned in total ....... 5.000.000 ₫" with its hint under the label.
class _Total extends StatelessWidget {
  const _Total({
    super.key,
    required this.icon,
    required this.label,
    required this.hint,
    required this.value,
  });

  final IconData icon;
  final String label;
  final String hint;
  final String value;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Row(
      children: [
        Icon(icon, size: 22, color: theme.colorScheme.onSurfaceVariant),
        const SizedBox(width: Space.sm),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: theme.textTheme.bodyMedium),
              Text(hint, style: theme.textTheme.bodySmall),
            ],
          ),
        ),
        const SizedBox(width: Space.sm),
        Text(value, style: theme.textTheme.titleSmall),
      ],
    );
  }
}
