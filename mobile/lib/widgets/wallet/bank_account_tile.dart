import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/withdrawal.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/banks.dart';
import '../ui/app_card.dart';
import '../ui/status_pill.dart';
import 'bank_logo.dart';

// A saved bank account: logo, bank, masked number and holder, a "default"
// pill, and whatever `trailing` the page puts at the end (a radio, a menu).
class BankAccountTile extends StatelessWidget {
  const BankAccountTile({
    super.key,
    required this.account,
    this.onTap,
    this.trailing,
  });

  final BankAccount account;
  final VoidCallback? onTap;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    return AppCard(
      key: Key('bankAccount.${account.id}'),
      onTap: onTap,
      child: Row(
        children: [
          BankLogo(bankCode: account.bankCode, bankName: account.bankName),
          const SizedBox(width: Space.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: Space.xs,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(
                      bankLabel(account.bankCode, account.bankName),
                      style: theme.textTheme.titleSmall,
                    ),
                    if (account.isDefault)
                      StatusPill(
                        label: l10n.withdrawBankDefault,
                        tone: StatusTone.success,
                      ),
                  ],
                ),
                Text(
                  '${maskAccountNumber(account.accountNumber)} · '
                  '${account.accountHolderName}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.bodySmall,
                ),
              ],
            ),
          ),
          ?trailing,
        ],
      ),
    );
  }
}
