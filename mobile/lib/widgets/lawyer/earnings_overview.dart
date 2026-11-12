import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../router/routes.dart';
import '../../state/earnings_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/stat_card.dart';

// The overview's earnings in short, as the tiles of the web's earnings
// page: what can be withdrawn, what still waits out the dispute window
// (and when the next one arrives), and what running consultations would
// pay. Both cards open the Earnings tab.
class EarningsOverview extends ConsumerWidget {
  const EarningsOverview({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final summary = ref.watch(earningsSummaryProvider).value;
    String money(int? amount) =>
        amount == null ? '—' : formatVnd(amount, l10n.localeName);
    void open() => context.go(Routes.lawyerEarnings);
    return Column(
      key: const Key('lawyer.earnings'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: StatCard(
                key: const Key('lawyer.earnings.available'),
                icon: Icons.account_balance_wallet_rounded,
                label: l10n.lawyerEarningsAvailable,
                value: money(summary?.available),
                onTap: open,
              ),
            ),
            const SizedBox(width: Space.sm),
            Expanded(
              child: StatCard(
                key: const Key('lawyer.earnings.pending'),
                icon: Icons.schedule_rounded,
                label: l10n.lawyerEarningsPending,
                value: money(summary?.pending),
                color: p.warning,
                onTap: open,
              ),
            ),
          ],
        ),
        if (summary?.nextSettleAt case final next?) ...[
          const SizedBox(height: Space.xs),
          Text(
            l10n.lawyerEarningsPendingNext(formatDateTime(next)),
            style: theme.textTheme.bodySmall,
          ),
        ],
        if (summary != null && summary.upcomingCount > 0) ...[
          const SizedBox(height: Space.xs),
          Text(
            l10n.lawyerEarningsUpcoming(
              summary.upcomingCount,
              money(summary.upcomingEarning),
            ),
            key: const Key('lawyer.earnings.upcoming'),
            style: theme.textTheme.bodySmall,
          ),
        ],
      ],
    );
  }
}
