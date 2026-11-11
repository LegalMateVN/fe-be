import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/withdrawal.dart';
import '../../services/core/api_exception.dart';
import '../../state/wallet_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/circle_icon_button.dart';
import '../../widgets/ui/dialogs.dart';
import '../../widgets/ui/state_views.dart';
import '../../widgets/wallet/bank_account_menu.dart';
import '../../widgets/wallet/bank_account_sheet.dart';
import '../../widgets/wallet/bank_account_tile.dart';

// The bank accounts to be paid out to (the web's section of the withdrawal
// page): add, edit, make default, remove (refused while a withdrawal to it
// is still waiting).
class BankAccountsScreen extends ConsumerWidget {
  const BankAccountsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final accounts = ref.watch(bankAccountsProvider);
    final service = ref.read(withdrawalServiceProvider);

    Future<void> run(Future<void> Function() action, String fallback) async {
      try {
        await action();
        ref.invalidate(bankAccountsProvider);
      } on ApiException catch (error) {
        if (context.mounted) {
          showToast(context, errorMessage(l10n, error, fallback: fallback));
        }
      }
    }

    Future<void> onAction(BankAccount account, BankAccountAction action) async {
      switch (action) {
        case BankAccountAction.makeDefault:
          await run(
            () => service.updateBankAccount(account.id, isDefault: true),
            l10n.withdrawBankSaveError,
          );
        case BankAccountAction.edit:
          final saved = await BankAccountSheet.show(context, account: account);
          if (saved != null && context.mounted) {
            showToast(context, l10n.withdrawBankSaved);
          }
        case BankAccountAction.remove:
          final confirmed = await showConfirmDialog(
            context,
            title: l10n.withdrawBankRemoveTitle,
            message: l10n.withdrawBankRemoveDesc,
            confirmLabel: l10n.withdrawBankRemove,
            cancelLabel: l10n.cancel,
            destructive: true,
          );
          if (confirmed) {
            await run(
              () => service.deleteBankAccount(account.id),
              l10n.withdrawBankRemoveError,
            );
          }
      }
    }

    Widget addButton({bool compact = false}) => AppButton(
      key: const Key('bankAccounts.add'),
      label: l10n.withdrawBankAdd,
      icon: Icons.add_rounded,
      expand: !compact,
      compact: compact,
      onPressed: () => BankAccountSheet.show(context),
    );

    return DetailScaffold(
      title: l10n.bankAccountsTitle,
      actions: [
        CircleIconButton(
          icon: Icons.add_rounded,
          tooltip: l10n.withdrawBankAdd,
          onPressed: () => BankAccountSheet.show(context),
        ),
      ],
      body: accounts.when(
        loading: () => const LoadingView(),
        error: (error, _) => ErrorState(
          error: error,
          fallback: l10n.withdrawLoadError,
          onRetry: () => ref.invalidate(bankAccountsProvider),
        ),
        data: (accounts) => accounts.isEmpty
            ? EmptyState(
                icon: Icons.account_balance_outlined,
                title: l10n.withdrawBankEmpty,
                action: addButton(compact: true),
              )
            : RefreshIndicator(
                onRefresh: () => ref.refresh(bankAccountsProvider.future),
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(
                    Space.page,
                    Space.md,
                    Space.page,
                    Space.xl,
                  ),
                  children: [
                    for (final account in accounts) ...[
                      BankAccountTile(
                        account: account,
                        trailing: BankAccountMenu(
                          account: account,
                          onSelected: (action) => onAction(account, action),
                        ),
                      ),
                      const SizedBox(height: Space.xs),
                    ],
                    const SizedBox(height: Space.sm),
                    Text(
                      l10n.withdrawBankNameHint,
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                  ],
                ),
              ),
      ),
    );
  }
}
