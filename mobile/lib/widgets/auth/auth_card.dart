import 'package:flutter/material.dart';

import '../../theme/tokens/dimens.dart';
import '../ui/app_card.dart';

// The white card of the sign-in screens: a two-line heading
// ("Xin chào / Quý khách,") above the form.
class AuthCard extends StatelessWidget {
  const AuthCard({super.key, required this.child, this.heading, this.subtitle});

  final String? heading;
  final String? subtitle;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return AppCard(
      bordered: false,
      shadow: true,
      padding: const EdgeInsets.fromLTRB(
        Space.lg,
        Space.xl,
        Space.lg,
        Space.lg,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (heading != null) ...[
            Text(heading!, style: theme.textTheme.displaySmall),
            const SizedBox(height: Space.xs),
          ],
          if (subtitle != null) ...[
            Text(subtitle!, style: theme.textTheme.bodySmall),
            const SizedBox(height: Space.xs),
          ],
          if (heading != null || subtitle != null)
            const SizedBox(height: Space.md),
          child,
        ],
      ),
    );
  }
}
