import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/withdrawal.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/banks.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';
import 'bank_logo.dart';
import 'withdrawal_status_pill.dart';

// One withdrawal request: amount and bank as sent, its LMW code, when, the
// transfer reference or the admin's note, its status, and "cancel" while
// waiting.
class WithdrawalTile extends StatelessWidget {
  const WithdrawalTile({super.key, required this.withdrawal, this.onCancel});

  final Withdrawal withdrawal;
  final VoidCallback? onCancel;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final w = withdrawal;
    return Padding(
      key: Key('withdrawal.${w.id}'),
      padding: const EdgeInsets.symmetric(
        horizontal: Space.md,
        vertical: Space.sm,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          BankLogo(bankCode: w.bankCode, bankName: w.bankName, size: 40),
          const SizedBox(width: Space.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  formatVnd(w.amount, l10n.localeName),
                  style: theme.textTheme.titleSmall,
                ),
                Text(
                  '${bankLabel(w.bankCode, w.bankName)} '
                  '${maskAccountNumber(w.accountNumber)}',
                  style: theme.textTheme.bodySmall,
                ),
                Text(
                  [
                    l10n.withdrawRequestCode(w.code),
                    formatDateTime(w.createdAt),
                    ?w.payoutReference,
                  ].join(' · '),
                  style: theme.textTheme.bodySmall,
                ),
                if (w.adminNote != null && w.adminNote!.isNotEmpty)
                  Text(w.adminNote!, style: theme.textTheme.bodySmall),
              ],
            ),
          ),
          const SizedBox(width: Space.xs),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              WithdrawalStatusPill(status: w.status),
              if (w.status == WithdrawalStatus.pending && onCancel != null) ...[
                const SizedBox(height: Space.xs),
                AppButton(
                  key: Key('withdrawal.${w.id}.cancel'),
                  label: l10n.withdrawCancelButton,
                  variant: AppButtonVariant.outline,
                  compact: true,
                  expand: false,
                  onPressed: onCancel,
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }
}
