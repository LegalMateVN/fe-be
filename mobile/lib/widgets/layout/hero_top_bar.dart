import 'package:flutter/material.dart';

import '../../theme/tokens/dimens.dart';
import '../ui/circle_icon_button.dart';

// The top row of a hero page: round back button (when there is somewhere to
// go back to), a white title, round actions on the right.
class HeroTopBar extends StatelessWidget {
  const HeroTopBar({super.key, required this.title, this.actions = const []});

  final String title;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: Space.xs),
    child: Row(
      children: [
        if (Navigator.canPop(context)) ...[
          CircleIconButton(
            key: const Key('page.back'),
            icon: Icons.chevron_left_rounded,
            tone: CircleIconTone.light,
            size: 36,
            onPressed: () => Navigator.maybePop(context),
          ),
          const SizedBox(width: Space.sm),
        ],
        Expanded(
          child: Text(
            title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(context).textTheme.headlineMedium
                ?.copyWith(color: Colors.white),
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
