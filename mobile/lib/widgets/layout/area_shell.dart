import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../theme/tokens/dimens.dart';
import 'bottom_inset.dart';
import 'floating_nav_bar.dart';

// A role's area: its tabs under the floating tab bar. The pages draw behind
// the bar (extendBody), and lists pad themselves with listPadding().
// `bubble` lies over every tab, between the status bar and the tab bar (the
// lawyer's draggable AI bubble), and places itself inside that area.
// Room for a round button resting over the bar and the gap under it.
const _bubbleSpace = Sizes.fab + Space.md;

class AreaShell extends StatelessWidget {
  const AreaShell({
    super.key,
    required this.shell,
    required this.items,
    this.bubble,
  });

  final StatefulNavigationShell shell;
  final List<NavItem> items;
  final Widget? bubble;

  @override
  Widget build(BuildContext context) {
    final padding = MediaQuery.paddingOf(context);
    // The bar, its margins and the home indicator.
    final barSpace = Sizes.navBar + Space.md + padding.bottom;
    final scaffold = Scaffold(
      extendBody: true,
      body: BottomInset(
        // And the bubble's resting place, so a list's last row can scroll
        // out from under it.
        value: barSpace + (bubble == null ? 0 : _bubbleSpace),
        child: shell,
      ),
      bottomNavigationBar: FloatingNavBar(
        items: items,
        currentIndex: shell.currentIndex,
        onTap: (index) =>
            shell.goBranch(index, initialLocation: index == shell.currentIndex),
      ),
    );
    if (bubble == null) return scaffold;
    return Stack(
      children: [
        scaffold,
        Positioned.fill(top: padding.top, bottom: barSpace, child: bubble!),
      ],
    );
  }
}
