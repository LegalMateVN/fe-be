import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../theme/tokens/dimens.dart';
import 'bottom_inset.dart';
import 'floating_nav_bar.dart';

// A role's area: its tabs under the floating tab bar. The pages draw behind
// the bar (extendBody), and lists pad themselves with listPadding().
class AreaShell extends StatelessWidget {
  const AreaShell({super.key, required this.shell, required this.items});

  final StatefulNavigationShell shell;
  final List<NavItem> items;

  @override
  Widget build(BuildContext context) => Scaffold(
    extendBody: true,
    body: BottomInset(
      // The bar, its margins and the home indicator.
      value: Sizes.navBar + Space.md + MediaQuery.paddingOf(context).bottom,
      child: shell,
    ),
    bottomNavigationBar: FloatingNavBar(
      items: items,
      currentIndex: shell.currentIndex,
      onTap: (index) =>
          shell.goBranch(index, initialLocation: index == shell.currentIndex),
    ),
  );
}
