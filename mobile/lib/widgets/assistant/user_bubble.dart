import 'package:flutter/material.dart';

import '../../models/chat.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

// The user's question: a red bubble on the right.
class UserBubble extends StatelessWidget {
  const UserBubble({super.key, required this.message});

  final ChatMessage message;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Align(
      alignment: Alignment.centerRight,
      child: Container(
        margin: const EdgeInsets.only(
          left: 56,
          top: Space.xs,
          bottom: Space.xs,
        ),
        padding: const EdgeInsets.symmetric(
          horizontal: Space.md,
          vertical: Space.sm,
        ),
        decoration: BoxDecoration(
          color: p.brand,
          borderRadius: const BorderRadius.only(
            topLeft: Radius.circular(Radii.lg),
            topRight: Radius.circular(Radii.lg),
            bottomLeft: Radius.circular(Radii.lg),
            bottomRight: Radius.circular(Radii.xs),
          ),
        ),
        child: SelectableText(
          message.content,
          style: Theme.of(context).textTheme.bodyMedium
              ?.copyWith(color: p.onBrand),
        ),
      ),
    );
  }
}
