import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../l10n/wallet_labels.dart';
import '../../models/topup.dart';
import '../ui/status_pill.dart';

class TopupStatusPill extends StatelessWidget {
  const TopupStatusPill({super.key, required this.status});

  final TopupStatus status;

  @override
  Widget build(BuildContext context) => StatusPill(
    label: AppLocalizations.of(context).topupStatusLabel(status),
    tone: switch (status) {
      TopupStatus.pending => StatusTone.warning,
      TopupStatus.paid => StatusTone.success,
      TopupStatus.failed => StatusTone.brand,
      TopupStatus.cancelled || TopupStatus.expired => StatusTone.neutral,
    },
  );
}
