import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';

enum StatusTone { neutral, brand, success, warning, info }

// A small rounded label with a tone ("Sẵn sàng tư vấn ngay", "Đã xác thực").
class StatusPill extends StatelessWidget {
  const StatusPill({
    super.key,
    required this.label,
    this.tone = StatusTone.neutral,
    this.dot = false,
    this.icon,
  });

  final String label;
  final StatusTone tone;
  final bool dot;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final (background, foreground) = switch (tone) {
      StatusTone.neutral => (p.surfaceMuted, p.textSecondary),
      StatusTone.brand => (p.brandSoft, p.brand),
      StatusTone.success => (p.successSoft, p.success),
      StatusTone.warning => (p.warningSoft, p.warning),
      StatusTone.info => (p.infoSoft, p.info),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (dot) ...[
            Container(
              width: 7,
              height: 7,
              decoration: BoxDecoration(
                color: foreground,
                shape: BoxShape.circle,
              ),
            ),
            const SizedBox(width: 6),
          ],
          if (icon != null) ...[
            Icon(icon, size: 14, color: foreground),
            const SizedBox(width: 4),
          ],
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: Theme.of(context).textTheme.labelSmall
                  ?.copyWith(color: foreground),
            ),
          ),
        ],
      ),
    );
  }
}
