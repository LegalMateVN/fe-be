import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/withdrawal.dart';
import '../../router/routes.dart';
import '../../services/core/api_exception.dart';
import '../../state/wallet_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/banks.dart';
import '../../utils/format.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/dialogs.dart';
import '../../widgets/ui/form_banner.dart';
import '../../widgets/ui/info_row.dart';
import '../../widgets/ui/state_views.dart';
import '../../widgets/ui/titled_card.dart';
import '../../widgets/wallet/amount_input.dart';
import '../../widgets/wallet/bank_account_picker.dart';
import '../../widgets/wallet/bank_logo.dart';
import '../../widgets/wallet/bank_account_sheet.dart';
import '../../widgets/wallet/withdrawal_code_sheet.dart';
import '../../widgets/wallet/withdrawal_tile.dart';

// Shortcut amounts (VND), as the web's withdrawal form.
const _quickAmounts = [100000, 500000, 1000000];

// Withdraw (web /wallet/withdraw and /lawyer/withdraw), for both roles:
// pick a saved bank account and an amount, confirm with the code mailed
// for it; the money leaves the balance at once until an admin pays or
// refuses it. The requests are listed under the form, cancellable while
// waiting.
class WithdrawScreen extends ConsumerStatefulWidget {
  const WithdrawScreen({super.key});

  @override
  ConsumerState<WithdrawScreen> createState() => _WithdrawScreenState();
}

class _WithdrawScreenState extends ConsumerState<WithdrawScreen> {
  final _formKey = GlobalKey<FormState>();
  final _amount = TextEditingController();
  final _scroll = ScrollController();
  int? _accountId;
  bool _sending = false;
  String? _error;
  String? _done;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.extentAfter < 300) {
        ref.read(withdrawalsProvider.notifier).loadMore();
      }
    });
  }

  @override
  void dispose() {
    _amount.dispose();
    _scroll.dispose();
    super.dispose();
  }

  // The chosen account, else the default one, else the first.
  BankAccount? _account(List<BankAccount> accounts) =>
      accounts.where((a) => a.id == _accountId).firstOrNull ??
      accounts.where((a) => a.isDefault).firstOrNull ??
      accounts.firstOrNull;

  void _moneyMoved() {
    for (final provider in withdrawalMovedProviders) {
      ref.invalidate(provider);
    }
  }

  Future<void> _addAccount() async {
    final saved = await BankAccountSheet.show(context);
    if (saved != null) setState(() => _accountId = saved.id);
  }

  // Step one: the backend checks the request and mails a code; step two is
  // the code sheet.
  Future<void> _submit(BankAccount account) async {
    if (!_formKey.currentState!.validate()) return;
    final l10n = AppLocalizations.of(context);
    final amount = parseAmount(_amount.text)!;
    setState(() {
      _sending = true;
      _error = null;
      _done = null;
    });
    try {
      final sent = await ref
          .read(withdrawalServiceProvider)
          .sendCode(bankAccountId: account.id, amount: amount);
      if (!mounted) return;
      setState(() => _sending = false);
      final request = await WithdrawalCodeSheet.show(
        context,
        bankAccountId: account.id,
        amount: amount,
        summary: l10n.withdrawCodeSummary(
          formatVnd(amount, l10n.localeName),
          '${bankLabel(account.bankCode, account.bankName)} '
          '${maskAccountNumber(account.accountNumber)}',
        ),
        sent: sent,
        leading: BankLogo(
          bankCode: account.bankCode,
          bankName: account.bankName,
          size: 36,
        ),
      );
      if (request == null || !mounted) return;
      _amount.clear();
      setState(
        () => _done = l10n.withdrawCreated(
          formatVnd(request.amount, l10n.localeName),
        ),
      );
      _moneyMoved();
    } on ApiException catch (error) {
      setState(() {
        _sending = false;
        _error = errorMessage(
          l10n,
          error,
          fallback: l10n.withdrawCodeSendError,
        );
      });
    }
  }

  Future<void> _cancel(Withdrawal withdrawal) async {
    final l10n = AppLocalizations.of(context);
    final confirmed = await showConfirmDialog(
      context,
      title: l10n.withdrawCancelTitle,
      message: l10n.withdrawCancelDesc,
      confirmLabel: l10n.withdrawCancelButton,
      cancelLabel: l10n.withdrawKeep,
      destructive: true,
    );
    if (!confirmed) return;
    try {
      await ref.read(withdrawalsProvider.notifier).cancel(withdrawal);
    } on ApiException catch (error) {
      if (mounted) {
        showToast(
          context,
          errorMessage(l10n, error, fallback: l10n.withdrawCancelError),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final options = ref.watch(withdrawalOptionsProvider);
    final accounts = ref.watch(bankAccountsProvider);
    final history = ref.watch(withdrawalsProvider);
    String vnd(int v) => formatVnd(v, l10n.localeName);

    if (options.hasError || accounts.hasError) {
      return DetailScaffold(
        title: l10n.withdrawTitle,
        body: ErrorState(
          error: options.error ?? accounts.error,
          fallback: l10n.withdrawLoadError,
          onRetry: () {
            ref.invalidate(withdrawalOptionsProvider);
            ref.invalidate(bankAccountsProvider);
          },
        ),
      );
    }
    final limits = options.value;
    final saved = accounts.value;
    if (limits == null || saved == null) {
      return DetailScaffold(
        title: l10n.withdrawTitle,
        body: const LoadingView(),
      );
    }
    final account = _account(saved);

    return DetailScaffold(
      title: l10n.withdrawTitle,
      bottomBar: account == null
          ? null
          : AppButton(
              key: const Key('withdraw.submit'),
              label: l10n.withdrawSubmit,
              icon: Icons.payments_outlined,
              loading: _sending,
              onPressed: limits.maxAmount < limits.minAmount
                  ? null
                  : () => _submit(account),
            ),
      body: RefreshIndicator(
        onRefresh: () async => _moneyMoved(),
        child: ListView(
          controller: _scroll,
          padding: const EdgeInsets.fromLTRB(
            Space.page,
            Space.lg,
            Space.page,
            Space.xl,
          ),
          children: [
            Text(l10n.withdrawSubtitle, style: theme.textTheme.bodyMedium),
            const SizedBox(height: Space.md),
            TitledCard(
              title: l10n.withdrawToAccount,
              actionLabel: l10n.withdrawManageAccounts,
              onAction: () => context.push(Routes.bankAccounts),
              child: account == null
                  ? EmptyState(
                      compact: true,
                      icon: Icons.account_balance_outlined,
                      title: l10n.withdrawBankEmpty,
                      action: AppButton(
                        key: const Key('withdraw.addAccount'),
                        label: l10n.withdrawBankAdd,
                        icon: Icons.add_rounded,
                        expand: false,
                        compact: true,
                        onPressed: _addAccount,
                      ),
                    )
                  : BankAccountPicker(
                      accounts: saved,
                      selected: account,
                      onChanged: (a) => setState(() => _accountId = a.id),
                      onAdd: _addAccount,
                    ),
            ),
            const SizedBox(height: Space.md),
            TitledCard(
              title: l10n.withdrawAmountLabel,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  InfoRow(
                    label: l10n.withdrawAvailable,
                    value: vnd(limits.availableBalance),
                  ),
                  InfoRow(
                    label: l10n.withdrawRemainingToday,
                    value: vnd(limits.remainingToday),
                  ),
                  const SizedBox(height: Space.xs),
                  Form(
                    key: _formKey,
                    child: AmountInput(
                      controller: _amount,
                      fieldKey: const Key('withdraw.amount'),
                      label: l10n.withdrawAmountLabel,
                      quickAmounts: _quickAmounts,
                      enabled: !_sending,
                      hint: l10n.withdrawLimitsHint(
                        vnd(limits.minAmount),
                        vnd(limits.dailyLimit),
                      ),
                      // The backend decides; this keeps the obvious cases
                      // off the wire.
                      validator: (text) {
                        final amount = parseAmount(text ?? '');
                        if (amount == null || amount < limits.minAmount) {
                          return l10n.withdrawAmountMin(vnd(limits.minAmount));
                        }
                        if (amount > limits.maxAmount) {
                          return l10n.withdrawAmountMax(vnd(limits.maxAmount));
                        }
                        return null;
                      },
                    ),
                  ),
                  if (_error != null) ...[
                    const SizedBox(height: Space.sm),
                    FormBanner.error(_error!),
                  ],
                  if (_done != null) ...[
                    const SizedBox(height: Space.sm),
                    FormBanner.success(_done!),
                  ],
                ],
              ),
            ),
            const SizedBox(height: Space.md),
            TitledCard(
              title: l10n.withdrawHistoryTitle,
              child: history.items.isEmpty && history.loading
                  ? const LoadingView(compact: true)
                  : history.items.isEmpty && history.error != null
                  ? ErrorState(
                      compact: true,
                      error: history.error,
                      fallback: l10n.withdrawLoadError,
                      onRetry: ref.read(withdrawalsProvider.notifier).refresh,
                    )
                  : history.items.isEmpty
                  ? EmptyState(
                      compact: true,
                      icon: Icons.receipt_long_outlined,
                      title: l10n.withdrawEmpty,
                    )
                  : Column(
                      children: [
                        for (var i = 0; i < history.items.length; i++) ...[
                          if (i > 0) const Divider(),
                          WithdrawalTile(
                            withdrawal: history.items[i],
                            onCancel: () => _cancel(history.items[i]),
                          ),
                        ],
                        if (history.loading) const LoadingView(compact: true),
                      ],
                    ),
            ),
          ],
        ),
      ),
    );
  }
}
