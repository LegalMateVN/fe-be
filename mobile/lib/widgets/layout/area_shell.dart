import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../theme/tokens/dimens.dart';
import 'bottom_inset.dart';
import 'floating_nav_bar.dart';
import 'tab_reselect.dart';

// A role's area: its tabs under the floating tab bar. The pages draw behind
// the bar (extendBody), and lists pad themselves with listPadding().
// `bubble` lies over every tab, between the status bar and the tab bar (the
// lawyer's draggable AI bubble), and places itself inside that area.
// Room for a round button resting over the bar and the gap under it.
const _bubbleSpace = Sizes.fab + Space.md;

class AreaShell extends StatefulWidget {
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
  State<AreaShell> createState() => _AreaShellState();
}

class _AreaShellState extends State<AreaShell> {
  final _reselect = TabReselect();

  @override
  void dispose() {
    _reselect.dispose();
    super.dispose();
  }

  void _onTap(int index) {
    final shell = widget.shell;
    // The open tab tapped again: its page goes back to the top and reloads
    // (TabReselectListener); a page pushed in the tab is popped instead.
    if (index == shell.currentIndex) _reselect.fire(index);
    shell.goBranch(index, initialLocation: index == shell.currentIndex);
  }

  @override
  Widget build(BuildContext context) {
    final shell = widget.shell;
    final bubble = widget.bubble;
    final padding = MediaQuery.paddingOf(context);
    // The bar, its margins and the home indicator.
    final barSpace = Sizes.navBar + Space.md + padding.bottom;
    final scaffold = Scaffold(
      extendBody: true,
      body: BottomInset(
        // And the bubble's resting place, so a list's last row can scroll
        // out from under it.
        value: barSpace + (bubble == null ? 0 : _bubbleSpace),
        child: TabReselectScope(reselect: _reselect, child: shell),
      ),
      bottomNavigationBar: FloatingNavBar(
        items: widget.items,
        currentIndex: shell.currentIndex,
        onTap: _onTap,
      ),
    );
    if (bubble == null) return scaffold;
    return Stack(
      children: [
        scaffold,
        Positioned.fill(top: padding.top, bottom: barSpace, child: bubble),
      ],
    );
  }
}
