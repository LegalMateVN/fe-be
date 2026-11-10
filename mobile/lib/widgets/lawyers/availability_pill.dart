import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../ui/status_pill.dart';

// "Available now" / "Online" / "In a consultation" / "Offline".
class AvailabilityPill extends StatelessWidget {
  const AvailabilityPill(this.status, {super.key, this.hideOffline = false});

  final AvailabilityStatus status;
  final bool hideOffline;

  @override
  Widget build(BuildContext context) {
    if (hideOffline && status == AvailabilityStatus.offline) {
      return const SizedBox.shrink();
    }
    final l10n = AppLocalizations.of(context);
    final (label, tone) = switch (status) {
      AvailabilityStatus.availableNow => (
        l10n.statusAvailableNow,
        StatusTone.success,
      ),
      AvailabilityStatus.online => (l10n.statusOnline, StatusTone.info),
      AvailabilityStatus.busy => (l10n.statusBusy, StatusTone.warning),
      AvailabilityStatus.offline => (l10n.statusOffline, StatusTone.neutral),
    };
    return StatusPill(label: label, tone: tone, dot: true);
  }
}
