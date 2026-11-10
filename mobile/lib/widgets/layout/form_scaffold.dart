import 'package:flutter/material.dart';

import '../../theme/tokens/dimens.dart';
import 'detail_scaffold.dart';

// A form page (mobile-app.md §4.3): DetailScaffold with a large heading in
// the content and the main button pinned at the bottom, above the keyboard.
class FormScaffold extends StatelessWidget {
  const FormScaffold({
    super.key,
    required this.title,
    required this.children,
    required this.submit,
    this.heading,
    this.subheading,
  });

  final String title;
  final String? heading;
  final String? subheading;
  final List<Widget> children;
  final Widget submit;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return DetailScaffold(
      title: title,
      bottomBar: submit,
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          Space.page,
          Space.lg,
          Space.page,
          Space.xl,
        ),
        children: [
          if (heading != null) ...[
            Text(heading!, style: theme.textTheme.displaySmall),
            const SizedBox(height: Space.xs),
          ],
          if (subheading != null) ...[
            Text(subheading!, style: theme.textTheme.bodyMedium),
            const SizedBox(height: Space.xs),
          ],
          if (heading != null || subheading != null)
            const SizedBox(height: Space.lg),
          ...children,
        ],
      ),
    );
  }
}
