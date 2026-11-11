import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../l10n/wallet_labels.dart';
import '../../models/withdrawal.dart';
import '../ui/status_pill.dart';

class WithdrawalStatusPill extends StatelessWidget {
  const WithdrawalStatusPill({super.key, required this.status});

  final WithdrawalStatus status;

  @override
  Widget build(BuildContext context) => StatusPill(
    label: AppLocalizations.of(context).withdrawalStatusLabel(status),
    tone: switch (status) {
      WithdrawalStatus.pending => StatusTone.warning,
      WithdrawalStatus.processing => StatusTone.info,
      WithdrawalStatus.paid => StatusTone.success,
      WithdrawalStatus.rejected => StatusTone.brand,
      WithdrawalStatus.cancelled => StatusTone.neutral,
    },
  );
}
