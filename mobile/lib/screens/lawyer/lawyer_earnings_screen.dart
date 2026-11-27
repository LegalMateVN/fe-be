import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/earnings_labels.dart';
import '../../l10n/generated/app_localizations.dart';
import '../../models/earnings.dart';
import '../../router/routes.dart';
import '../../state/account_state.dart';
import '../../state/earnings_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/lawyer/earnings_row_tile.dart';
import '../../widgets/lawyer/earnings_summary_panel.dart';
import '../../widgets/layout/list_page_scaffold.dart';
import '../../widgets/ui/app_chip.dart';
import '../../widgets/ui/state_views.dart';
import '../../widgets/layout/tab_reselect.dart';

// The lawyer's "Thu nhập" tab (mobile-app.md §8.3, step 8d), the web's
// /lawyer/earnings: what can be withdrawn and what still waits, the totals,
// then one row per consultation filtered by where its money sits, more as
// it scrolls. Read-only; Withdraw opens the wallet's withdrawal page.
class LawyerEarningsScreen extends ConsumerStatefulWidget {
  const LawyerEarningsScreen({super.key});

  @override
  ConsumerState<LawyerEarningsScreen> createState() =>
      _LawyerEarningsScreenState();
}

class _LawyerEarningsScreenState extends ConsumerState<LawyerEarningsScreen> {
  final _scroll = ScrollController();
  final _refreshKey = GlobalKey<RefreshIndicatorState>();

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.extentAfter < 300) {
        final tab = ref.read(earningsTabProvider);
        ref.read(earningsRowsProvider(tab).notifier).loadMore();
      }
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _withdraw() async {
    await context.push(Routes.withdraw);
    // A withdrawal takes from "available": read the figures again.
    if (mounted) ref.invalidate(earningsSummaryProvider);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final tab = ref.watch(earningsTabProvider);
    return TabReselectListener(
      controller: _scroll,
      refreshKey: _refreshKey,
      child: ListPageScaffold(
        title: l10n.tabEarnings,
        filters: ChipRow(
          children: [
            for (final value in EarningsTab.values)
              AppChip(
                key: Key('earnings.tab.${value.name}'),
                label: l10n.earningsTabLabel(value),
                selected: tab == value,
                onTap: () =>
                    ref.read(earningsTabProvider.notifier).select(value),
              ),
          ],
        ),
        body: _list(context, tab),
      ),
    );
  }

  Widget _list(BuildContext context, EarningsTab tab) {
    final l10n = AppLocalizations.of(context);
    final summary = ref.watch(earningsSummaryProvider);
    final list = ref.watch(earningsRowsProvider(tab));
    final controller = ref.read(earningsRowsProvider(tab).notifier);
    Future<void> refresh() async {
      ref
        ..invalidate(earningsSummaryProvider)
        ..invalidate(walletSummaryProvider);
      await controller.refresh();
    }

    final header = Padding(
      padding: const EdgeInsets.only(bottom: Space.md),
      child: summary.hasError && summary.value == null
          ? ErrorState(
              compact: true,
              error: summary.error,
              fallback: l10n.lawyerEarningsLoadError,
              onRetry: () => ref.invalidate(earningsSummaryProvider),
            )
          : EarningsSummaryPanel(summary: summary.value, onWithdraw: _withdraw),
    );

    final Widget? placeholder;
    if (list.items.isEmpty && list.loading) {
      placeholder = const LoadingView(compact: true);
    } else if (list.items.isEmpty && list.error != null) {
      placeholder = ErrorState(
        compact: true,
        error: list.error,
        fallback: l10n.lawyerEarningsLoadError,
        onRetry: controller.refresh,
      );
    } else if (list.items.isEmpty) {
      placeholder = EmptyState(
        compact: true,
        icon: Icons.receipt_long_outlined,
        title: l10n.lawyerEarningsEmpty,
      );
    } else {
      placeholder = null;
    }

    return RefreshIndicator(
      key: _refreshKey,
      onRefresh: refresh,
      child: ListView.separated(
        key: const Key('earnings.list'),
        controller: _scroll,
        // Short content still pulls to refresh.
        physics: const AlwaysScrollableScrollPhysics(),
        padding: listPadding(context),
        itemCount: placeholder != null
            ? 2
            : list.items.length + 1 + (list.loading ? 1 : 0),
        separatorBuilder: (_, index) =>
            SizedBox(height: index == 0 ? 0 : Space.sm),
        itemBuilder: (context, index) {
          if (index == 0) return header;
          if (placeholder != null) return placeholder;
          if (index > list.items.length) {
            return const LoadingView(compact: true);
          }
          final row = list.items[index - 1];
          return EarningsRowTile(
            row: row,
            onTap: () =>
                context.push(Routes.lawyerConsultation(row.consultationSlug)),
          );
        },
      ),
    );
  }
}
