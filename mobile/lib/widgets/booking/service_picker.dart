import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';

// The services of the current mode as radio rows: name, channels, length,
// price.
class ServicePicker extends StatelessWidget {
  const ServicePicker({
    super.key,
    required this.options,
    required this.selectedId,
    required this.onSelect,
  });

  final List<LawyerService> options;
  final int? selectedId;
  final ValueChanged<int> onSelect;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      for (final service in options) ...[
        if (service != options.first) const SizedBox(height: Space.xs),
        _ServiceRow(
          service: service,
          selected: service.id == selectedId,
          onTap: () => onSelect(service.id),
        ),
      ],
    ],
  );
}

class _ServiceRow extends StatelessWidget {
  const _ServiceRow({
    required this.service,
    required this.selected,
    required this.onTap,
  });

  final LawyerService service;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    return Material(
      color: selected ? p.brandSoft : p.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Radii.md),
        side: BorderSide(color: selected ? p.brand : p.border),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        key: Key('booking.service.${service.id}'),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(Space.sm),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                selected
                    ? Icons.radio_button_checked_rounded
                    : Icons.radio_button_off_rounded,
                size: 20,
                color: selected ? p.brand : p.textSecondary,
              ),
              const SizedBox(width: Space.xs),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(service.name, style: theme.textTheme.titleSmall),
                    const SizedBox(height: 2),
                    Text(
                      [
                        service.allowsCall
                            ? l10n.channelChatAndCall
                            : l10n.channelChatOnly,
                        l10n.minutes(service.durationMinutes),
                      ].join(' · '),
                      style: theme.textTheme.bodySmall,
                    ),
                  ],
                ),
              ),
              const SizedBox(width: Space.xs),
              Text(
                formatVnd(service.price, l10n.localeName),
                style: theme.textTheme.titleSmall?.copyWith(color: p.brand),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
