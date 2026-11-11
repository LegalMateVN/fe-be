import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/withdrawal.dart';

enum BankAccountAction { makeDefault, edit, remove }

// The "⋮" of a saved account: make default (unless it is), edit, remove.
class BankAccountMenu extends StatelessWidget {
  const BankAccountMenu({
    super.key,
    required this.account,
    required this.onSelected,
  });

  final BankAccount account;
  final ValueChanged<BankAccountAction> onSelected;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    PopupMenuItem<BankAccountAction> item(
      BankAccountAction action,
      IconData icon,
      String label,
    ) => PopupMenuItem(
      key: Key('bankAccount.${account.id}.${action.name}'),
      value: action,
      child: Row(
        children: [
          Icon(icon, size: 20),
          const SizedBox(width: 12),
          Text(label),
        ],
      ),
    );
    return PopupMenuButton<BankAccountAction>(
      key: Key('bankAccount.${account.id}.menu'),
      onSelected: onSelected,
      itemBuilder: (_) => [
        if (!account.isDefault)
          item(
            BankAccountAction.makeDefault,
            Icons.check_circle_outline_rounded,
            l10n.withdrawBankMakeDefault,
          ),
        item(
          BankAccountAction.edit,
          Icons.edit_outlined,
          l10n.withdrawBankEdit,
        ),
        item(
          BankAccountAction.remove,
          Icons.delete_outline_rounded,
          l10n.withdrawBankRemove,
        ),
      ],
    );
  }
}
