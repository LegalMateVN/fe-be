import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/availability.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

// One open window in the day list: its hours, how many bookings it holds,
// and the remove button (which closes a booked one through force-delete).
class OpenWindowChip extends StatelessWidget {
  const OpenWindowChip({
    super.key,
    required this.window,
    required this.deleting,
    required this.onDelete,
  });

  final MyAvailabilityWindow window;
  // This window is being removed.
  final bool deleting;
  // Null while another removal runs.
  final VoidCallback? onDelete;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final time = DateFormat.Hm(l10n.localeName);
    return Container(
      key: Key('openWindow.${window.id}'),
      padding: const EdgeInsets.only(left: Space.sm),
      decoration: BoxDecoration(
        color: p.surface,
        border: Border.all(color: p.border),
        borderRadius: BorderRadius.circular(Radii.md),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Both shrink on a narrow phone or a large font, never overflow.
          Flexible(
            child: Text(
              '${time.format(window.startAt)} – ${time.format(window.endAt)}',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.bodyMedium?.copyWith(
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            ),
          ),
          if (window.isBooked) ...[
            const SizedBox(width: Space.xs),
            Flexible(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(
                  color: p.brandSoft,
                  borderRadius: BorderRadius.circular(Radii.sm),
                ),
                child: Text(
                  l10n.lawyerScheduleBooked(window.booked.length),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.labelSmall?.copyWith(color: p.brand),
                ),
              ),
            ),
          ],
          SizedBox(
            width: 40,
            height: 40,
            child: deleting
                ? const Padding(
                    padding: EdgeInsets.all(12),
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : IconButton(
                    key: Key('openWindow.${window.id}.delete'),
                    tooltip: window.isBooked
                        ? l10n.lawyerScheduleDeleteBooked
                        : l10n.lawyerScheduleDelete,
                    iconSize: 18,
                    icon: Icon(Icons.close_rounded, color: p.textSecondary),
                    onPressed: onDelete,
                  ),
          ),
        ],
      ),
    );
  }
}
