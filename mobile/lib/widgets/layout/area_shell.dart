import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../theme/tokens/dimens.dart';
import 'bottom_inset.dart';
import 'floating_nav_bar.dart';

// A role's area: its tabs under the floating tab bar. The pages draw behind
// the bar (extendBody), and lists pad themselves with listPadding().
// `floatingActionButton` stands above the bar on every tab (the lawyer's AI
// button).
// A round button over the bar and the gap under it.
const _fabSpace = Sizes.fab + Space.md;

class AreaShell extends StatelessWidget {
  const AreaShell({
    super.key,
    required this.shell,
    required this.items,
    this.floatingActionButton,
  });

  final StatefulNavigationShell shell;
  final List<NavItem> items;
  final Widget? floatingActionButton;

  @override
  Widget build(BuildContext context) => Scaffold(
    extendBody: true,
    body: BottomInset(
      // The bar, its margins and the home indicator — and the button over
      // it, so a list's last row can scroll out from under it.
      value:
          Sizes.navBar +
          Space.md +
          MediaQuery.paddingOf(context).bottom +
          (floatingActionButton == null ? 0 : _fabSpace),
      child: shell,
    ),
    floatingActionButton: floatingActionButton,
    bottomNavigationBar: FloatingNavBar(
      items: items,
      currentIndex: shell.currentIndex,
      onTap: (index) =>
          shell.goBranch(index, initialLocation: index == shell.currentIndex),
    ),
  );
}
