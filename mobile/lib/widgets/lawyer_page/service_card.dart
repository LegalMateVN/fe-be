import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/status_pill.dart';

// One service of the lawyer: name and price, area, length, how it is held,
// and whether it can be taken right away.
class ServiceCard extends StatelessWidget {
  const ServiceCard({super.key, required this.service});

  final LawyerService service;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.all(Space.md),
      decoration: BoxDecoration(
        color: p.surfaceMuted,
        borderRadius: BorderRadius.circular(Radii.md),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(service.name, style: theme.textTheme.titleSmall),
              ),
              const SizedBox(width: Space.xs),
              Text(
                formatVnd(service.price, l10n.localeName),
                style: theme.textTheme.titleSmall?.copyWith(color: p.brand),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            [
              service.practiceArea.label(l10n.localeName),
              l10n.minutes(service.durationMinutes),
            ].join(' · '),
            style: theme.textTheme.bodySmall,
          ),
          if (service.description?.isNotEmpty ?? false) ...[
            const SizedBox(height: Space.xs),
            Text(service.description!, style: theme.textTheme.bodySmall),
          ],
          const SizedBox(height: Space.sm),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              StatusPill(
                icon: service.allowsCall
                    ? Icons.call_outlined
                    : Icons.chat_bubble_outline_rounded,
                label: service.allowsCall
                    ? l10n.channelChatAndCall
                    : l10n.channelChatOnly,
                tone: StatusTone.info,
              ),
              if (service.allowInstant)
                StatusPill(
                  icon: Icons.bolt_rounded,
                  label: l10n.instantBadge,
                  tone: StatusTone.success,
                ),
            ],
          ),
        ],
      ),
    );
  }
}
