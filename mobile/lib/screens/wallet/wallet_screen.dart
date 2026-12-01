import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/auth_user.dart';
import '../../router/routes.dart';
import '../../state/account_state.dart';
import '../../state/auth_state.dart';
import '../../state/wallet_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/section_header.dart';
import '../../widgets/ui/state_views.dart';
import '../../widgets/wallet/transaction_tile.dart';
import '../../widgets/wallet/wallet_balances.dart';

// The wallet, for both roles (web /wallet and /lawyer/wallet): balances,
// top up (clients only) and withdraw, then the ledger, more as it scrolls.
class WalletScreen extends ConsumerStatefulWidget {
  const WalletScreen({super.key});

  @override
  ConsumerState<WalletScreen> createState() => _WalletScreenState();
}

class _WalletScreenState extends ConsumerState<WalletScreen> {
  final _scroll = ScrollController();

  @override
  void initState() {
    super.initState();
    // walletSummaryProvider stays alive for the account tab, so it can hold
    // a balance from before a change made on the server (a refund, an admin
    // adjustment) while the ledger below is read fresh: read it again.
    Future.microtask(() {
      if (mounted) ref.invalidate(walletSummaryProvider);
    });
    _scroll.addListener(() {
      if (_scroll.position.extentAfter < 300) {
        ref.read(walletTransactionsProvider.notifier).loadMore();
      }
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _refresh() async {
    ref.invalidate(walletSummaryProvider);
    await ref.read(walletTransactionsProvider.notifier).refresh();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final auth = ref.watch(authControllerProvider);
    final isLawyer = auth is SignedIn && auth.user.role == UserRole.lawyer;
    final summary = ref.watch(walletSummaryProvider);
    final history = ref.watch(walletTransactionsProvider);
    final controller = ref.read(walletTransactionsProvider.notifier);
    final wallet = summary.value;

    final Widget historyBody;
    if (history.items.isEmpty && history.loading) {
      historyBody = const LoadingView(compact: true);
    } else if (history.items.isEmpty && history.error != null) {
      historyBody = ErrorState(
        compact: true,
        error: history.error,
        fallback: l10n.walletLoadError,
        onRetry: controller.refresh,
      );
    } else if (history.items.isEmpty) {
      historyBody = EmptyState(
        compact: true,
        icon: Icons.receipt_long_outlined,
        title: l10n.walletEmpty,
      );
    } else {
      historyBody = Column(
        children: [
          for (var i = 0; i < history.items.length; i++) ...[
            if (i > 0) const Divider(indent: 64),
            TransactionTile(transaction: history.items[i]),
          ],
          if (history.loading) const LoadingView(compact: true),
        ],
      );
    }

    return DetailScaffold(
      title: l10n.walletTitle,
      body: RefreshIndicator(
        onRefresh: _refresh,
        child: ListView(
          controller: _scroll,
          padding: const EdgeInsets.only(bottom: Space.xxl),
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(
                Space.page,
                Space.md,
                Space.page,
                0,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (summary.hasError && wallet == null) ...[
                    ErrorState(
                      compact: true,
                      error: summary.error,
                      fallback: l10n.walletLoadError,
                      onRetry: () => ref.invalidate(walletSummaryProvider),
                    ),
                  ] else
                    WalletBalances(
                      summary: wallet,
                      // A client's pending bucket only fills by accident;
                      // show it then, as the web does.
                      showPending:
                          isLawyer || (wallet?.pendingBalance ?? 0) > 0,
                    ),
                  const SizedBox(height: Space.md),
                  Row(
                    children: [
                      // A lawyer's wallet only fills from earnings (§2).
                      if (!isLawyer) ...[
                        Expanded(
                          child: AppButton(
                            key: const Key('wallet.topup'),
                            label: l10n.walletTopupCta,
                            icon: Icons.add_rounded,
                            variant: AppButtonVariant.brand,
                            onPressed: () => context.push(Routes.walletTopup),
                          ),
                        ),
                        const SizedBox(width: Space.sm),
                      ],
                      Expanded(
                        child: AppButton(
                          key: const Key('wallet.withdraw'),
                          label: l10n.walletWithdrawCta,
                          icon: Icons.payments_outlined,
                          variant: AppButtonVariant.outline,
                          onPressed: () => context.push(Routes.withdraw),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: Space.lg),
                  SectionHeader(title: l10n.walletHistoryTitle),
                  const SizedBox(height: Space.xs),
                ],
              ),
            ),
            historyBody,
          ],
        ),
      ),
    );
  }
}
