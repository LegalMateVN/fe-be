import 'package:flutter/material.dart';

import '../../theme/tokens/dimens.dart';
import 'app_card.dart';
import 'section_header.dart';

// A card with a section title on top (profile sections, settings groups).
class TitledCard extends StatelessWidget {
  const TitledCard({
    super.key,
    required this.title,
    required this.child,
    this.actionLabel,
    this.onAction,
  });

  final String title;
  final Widget child;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) => AppCard(
    bordered: false,
    shadow: true,
    padding: const EdgeInsets.all(Space.lg),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionHeader(
          title: title,
          actionLabel: actionLabel,
          onAction: onAction,
        ),
        const SizedBox(height: Space.sm),
        child,
      ],
    ),
  );
}
