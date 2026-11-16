import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

// A section title with an optional red "Xem tất cả >" link.
class SectionHeader extends StatelessWidget {
  const SectionHeader({
    super.key,
    required this.title,
    this.actionLabel,
    this.onAction,
  });

  final String title;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final title = Text(
      this.title,
      style: Theme.of(context).textTheme.titleMedium,
    );
    if (actionLabel == null) return title;
    // Title left, link right; on a narrow phone where both don't fit, the
    // link drops under the title instead of squeezing it to a word per
    // line (seen on a 354dp Realme, withdraw page).
    return Wrap(
      alignment: WrapAlignment.spaceBetween,
      crossAxisAlignment: WrapCrossAlignment.center,
      spacing: Space.xs,
      children: [
        title,
        InkWell(
          onTap: onAction,
          borderRadius: BorderRadius.circular(8),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Flexible(
                  child: Text(
                    actionLabel!,
                    style: Theme.of(context).textTheme.labelLarge
                        ?.copyWith(color: p.brand),
                  ),
                ),
                Icon(Icons.chevron_right_rounded, color: p.brand, size: 20),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
