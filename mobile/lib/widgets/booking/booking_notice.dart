import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

enum NoticeTone { success, warning, muted }

// A tinted line on the booking panel: the lawyer is ready now, not taking
// requests, the form was prefilled, the prefilled time is gone.
class BookingNotice extends StatelessWidget {
  const BookingNotice({
    super.key,
    required this.message,
    this.tone = NoticeTone.muted,
    this.action,
  });

  final String message;
  final NoticeTone tone;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final (background, foreground) = switch (tone) {
      NoticeTone.success => (p.successSoft, p.success),
      NoticeTone.warning => (p.warningSoft, p.warning),
      NoticeTone.muted => (p.surfaceMuted, p.textSecondary),
    };
    return Container(
      padding: const EdgeInsets.all(Space.sm),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(Radii.md),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            tone == NoticeTone.success
                ? Icons.bolt_rounded
                : Icons.info_outline_rounded,
            size: 20,
            color: foreground,
          ),
          const SizedBox(width: Space.xs),
          Expanded(
            // Min: as a page's bottom bar it would otherwise take the
            // whole screen.
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  message,
                  style: Theme.of(context).textTheme.bodyMedium
                      ?.copyWith(color: p.textPrimary),
                ),
                ?action,
              ],
            ),
          ),
        ],
      ),
    );
  }
}
