import 'package:flutter/material.dart';

import '../../theme/tokens/dimens.dart';

// "Cuộc gọi"-style header: a big bold title on the left, round buttons on
// the right.
class LargeTitleHeader extends StatelessWidget {
  const LargeTitleHeader({
    super.key,
    required this.title,
    this.actions = const [],
    this.leading,
  });

  final String title;
  final List<Widget> actions;
  final Widget? leading;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(
      Space.page,
      Space.sm,
      Space.page,
      Space.sm,
    ),
    child: Row(
      children: [
        if (leading != null) ...[leading!, const SizedBox(width: Space.sm)],
        Expanded(
          child: Text(
            title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(context).textTheme.displaySmall,
          ),
        ),
        for (final action in actions) ...[
          const SizedBox(width: Space.xs),
          action,
        ],
      ],
    ),
  );
}
