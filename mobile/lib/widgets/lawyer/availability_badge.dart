import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';

// "Available now" / "Online" / "In a consultation" / "Offline".
class AvailabilityBadge extends StatelessWidget {
  const AvailabilityBadge(this.status, {super.key, this.hideOffline = false});

  final AvailabilityStatus status;
  final bool hideOffline;

  @override
  Widget build(BuildContext context) {
    if (hideOffline && status == AvailabilityStatus.offline) {
      return const SizedBox.shrink();
    }
    final l10n = AppLocalizations.of(context);
    final scheme = Theme.of(context).colorScheme;
    final (label, color) = switch (status) {
      AvailabilityStatus.availableNow => (
        l10n.statusAvailableNow,
        const Color(0xFF16A34A),
      ),
      AvailabilityStatus.online => (l10n.statusOnline, const Color(0xFF2563EB)),
      AvailabilityStatus.busy => (l10n.statusBusy, const Color(0xFFD97706)),
      AvailabilityStatus.offline => (l10n.statusOffline, scheme.outline),
    };
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        ),
        const SizedBox(width: 6),
        Flexible(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(context).textTheme.labelMedium
                ?.copyWith(color: color),
          ),
        ),
      ],
    );
  }
}
