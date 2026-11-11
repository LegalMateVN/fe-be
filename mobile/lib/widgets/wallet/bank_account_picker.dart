import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/withdrawal.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'bank_account_tile.dart';

// The account a withdrawal goes to; tapping it lists the others (and "add
// account") in a sheet.
class BankAccountPicker extends StatelessWidget {
  const BankAccountPicker({
    super.key,
    required this.accounts,
    required this.selected,
    required this.onChanged,
    required this.onAdd,
  });

  final List<BankAccount> accounts;
  final BankAccount selected;
  final ValueChanged<BankAccount> onChanged;
  final VoidCallback onAdd;

  Future<void> _choose(BuildContext context) async {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final picked = await showModalBottomSheet<Object>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      builder: (context) => SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(
            Space.page,
            0,
            Space.page,
            Space.md,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                l10n.withdrawChooseAccount,
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              const SizedBox(height: Space.sm),
              for (final account in accounts) ...[
                BankAccountTile(
                  account: account,
                  onTap: () => Navigator.pop(context, account),
                  trailing: Icon(
                    account.id == selected.id
                        ? Icons.radio_button_checked_rounded
                        : Icons.radio_button_off_rounded,
                    color: account.id == selected.id
                        ? p.brand
                        : p.textSecondary,
                  ),
                ),
                const SizedBox(height: Space.xs),
              ],
              TextButton.icon(
                key: const Key('withdraw.pickerAdd'),
                onPressed: () => Navigator.pop(context, 'add'),
                icon: const Icon(Icons.add_rounded),
                label: Text(l10n.withdrawBankAdd),
              ),
            ],
          ),
        ),
      ),
    );
    if (picked is BankAccount) onChanged(picked);
    if (picked == 'add') onAdd();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return BankAccountTile(
      key: const Key('withdraw.account'),
      account: selected,
      onTap: () => _choose(context),
      trailing: Text(
        l10n.withdrawChangeAccount,
        style: Theme.of(context).textTheme.labelLarge
            ?.copyWith(color: context.palette.brand),
      ),
    );
  }
}
