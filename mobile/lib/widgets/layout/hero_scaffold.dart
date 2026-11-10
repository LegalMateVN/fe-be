import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../theme/tokens/dimens.dart';
import 'bottom_inset.dart';
import 'detail_scaffold.dart';
import 'gradient_header.dart';

// The "front page" layout (mobile-app.md §4.3): a red gradient header with
// white cards rising out of it, everything scrolling together.
class HeroScaffold extends StatelessWidget {
  const HeroScaffold({
    super.key,
    required this.children,
    this.gradientHeight = 320,
    this.onRefresh,
    this.floatingActionButton,
    this.bottomBar,
  });

  // The page, top to bottom; the first ones sit on the gradient.
  final List<Widget> children;
  final double gradientHeight;
  final Future<void> Function()? onRefresh;
  final Widget? floatingActionButton;
  // Pinned at the bottom (the lawyer profile's "Book").
  final Widget? bottomBar;

  @override
  Widget build(BuildContext context) {
    final padding = MediaQuery.paddingOf(context);
    final list = ListView(
      padding: EdgeInsets.zero,
      physics: const AlwaysScrollableScrollPhysics(),
      children: [
        Stack(
          children: [
            GradientHeader(height: gradientHeight + padding.top),
            Padding(
              padding: EdgeInsets.fromLTRB(
                Space.page,
                padding.top + Space.sm,
                Space.page,
                Space.xl + bottomInset(context),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: children,
              ),
            ),
          ],
        ),
      ],
    );
    return AnnotatedRegion<SystemUiOverlayStyle>(
      // White status bar icons over the red.
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        floatingActionButton: floatingActionButton,
        bottomNavigationBar: bottomBar == null
            ? null
            : BottomBar(child: bottomBar!),
        body: onRefresh == null
            ? list
            : RefreshIndicator(onRefresh: onRefresh!, child: list),
      ),
    );
  }
}
