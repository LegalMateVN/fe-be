import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer_service.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_card.dart';
import '../ui/app_switch.dart';
import '../ui/status_pill.dart';

// One of the lawyer's services, as a row of the web's /lawyer/services:
// name (dimmed and marked when switched off), area, chat / call, duration,
// how clients book, description, price, and switch / edit / delete.
class MyServiceTile extends StatelessWidget {
  const MyServiceTile({
    super.key,
    required this.service,
    required this.busy,
    required this.onToggle,
    required this.onEdit,
    required this.onDelete,
    this.youReceive,
  });

  final MyLawyerService service;
  // Some switch is being saved: all of them wait.
  final bool busy;
  final ValueChanged<bool> onToggle;
  final VoidCallback onEdit;
  final VoidCallback onDelete;
  // "Bạn nhận được …" under the price (accountant-voucher.md § B8 L1).
  final String? youReceive;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final s = service;
    final meta = theme.textTheme.bodySmall;
    Widget fact(IconData icon, String text) => Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 15, color: p.textSecondary),
        const SizedBox(width: 4),
        Text(text, style: meta),
      ],
    );
    return AppCard(
      key: Key('service.${s.id}'),
      bordered: false,
      shadow: true,
      color: s.isActive ? null : p.surfaceMuted,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Opacity(
            opacity: s.isActive ? 1 : 0.6,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: Space.xs,
                  runSpacing: 4,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(s.name, style: theme.textTheme.titleSmall),
                    if (!s.isActive)
                      StatusPill(label: l10n.lawyerServicesInactive),
                  ],
                ),
                const SizedBox(height: Space.xs),
                Wrap(
                  spacing: Space.sm,
                  runSpacing: 4,
                  children: [
                    Text(s.practiceArea.label(l10n.localeName), style: meta),
                    fact(
                      s.allowsCall
                          ? Icons.call_outlined
                          : Icons.chat_bubble_outline_rounded,
                      s.allowsCall
                          ? l10n.channelChatAndCall
                          : l10n.bookingChannelChat,
                    ),
                    fact(
                      Icons.schedule_rounded,
                      l10n.minutes(s.durationMinutes),
                    ),
                    if (s.allowScheduled)
                      fact(
                        Icons.calendar_month_outlined,
                        l10n.lawyerServiceScheduled,
                      ),
                    if (s.allowInstant)
                      fact(Icons.bolt_rounded, l10n.lawyerServiceInstant),
                  ],
                ),
                if (s.description?.isNotEmpty ?? false) ...[
                  const SizedBox(height: Space.xs),
                  Text(
                    s.description!,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodyMedium,
                  ),
                ],
              ],
            ),
          ),
          Divider(height: Space.lg, color: p.border),
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      formatVnd(s.price, l10n.localeName),
                      style: theme.textTheme.titleMedium?.copyWith(
                        color: p.brand,
                      ),
                    ),
                    if (youReceive != null)
                      Text(
                        youReceive!,
                        key: Key('service.${s.id}.youReceive'),
                        style: meta,
                      ),
                  ],
                ),
              ),
              Tooltip(
                message: l10n.lawyerServicesToggle,
                child: AppSwitch(
                  key: Key('service.${s.id}.toggle'),
                  value: s.isActive,
                  onChanged: busy ? null : onToggle,
                ),
              ),
              IconButton(
                key: Key('service.${s.id}.edit'),
                tooltip: l10n.lawyerServiceEdit,
                icon: const Icon(Icons.edit_outlined),
                onPressed: onEdit,
              ),
              IconButton(
                key: Key('service.${s.id}.delete'),
                tooltip: l10n.lawyerServiceDelete,
                icon: Icon(Icons.delete_outline_rounded, color: p.brand),
                onPressed: onDelete,
              ),
            ],
          ),
        ],
      ),
    );
  }
}
