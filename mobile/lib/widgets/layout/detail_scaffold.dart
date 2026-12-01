import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/circle_icon_button.dart';

// A pushed page (mobile-app.md §4.3): white bar with the black round back
// button and the title, grey content, an optional bar pinned at the bottom.
class DetailScaffold extends StatelessWidget {
  const DetailScaffold({
    super.key,
    required this.title,
    required this.body,
    this.actions = const [],
    this.bottomBar,
    this.titleWidget,
  });

  final String title;
  // Shown instead of `title` (a chat room's avatar and name).
  final Widget? titleWidget;
  final Widget body;
  final List<Widget> actions;
  final Widget? bottomBar;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Scaffold(
      appBar: AppBar(
        backgroundColor: p.surface,
        automaticallyImplyLeading: false,
        titleSpacing: 0,
        toolbarHeight: 64,
        leadingWidth: 64,
        leading: Navigator.canPop(context)
            ? const Center(child: BackCircleButton())
            : null,
        title: Padding(
          padding: EdgeInsets.only(
            left: Navigator.canPop(context) ? 0 : Space.page,
          ),
          child:
              titleWidget ??
              Text(title, maxLines: 1, overflow: TextOverflow.ellipsis),
        ),
        actions: [
          for (final action in actions) ...[
            action,
            const SizedBox(width: Space.xs),
          ],
          const SizedBox(width: Space.xs),
        ],
      ),
      body: body,
      bottomNavigationBar: bottomBar == null
          ? null
          : BottomBar(child: bottomBar!),
    );
  }
}

// White bar pinned at the bottom of a page, above the home indicator.
class BottomBar extends StatelessWidget {
  const BottomBar({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: p.surface,
        border: Border(top: BorderSide(color: p.border)),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            Space.page,
            Space.sm,
            Space.page,
            Space.sm,
          ),
          child: child,
        ),
      ),
    );
  }
}
