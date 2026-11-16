import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../theme/tokens/dimens.dart';
import 'bottom_inset.dart';
import 'floating_nav_bar.dart';

// A role's area: its tabs under the floating tab bar. The pages draw behind
// the bar (extendBody), and lists pad themselves with listPadding().
class AreaShell extends StatefulWidget {
  const AreaShell({super.key, required this.shell, required this.items});

  final StatefulNavigationShell shell;
  final List<NavItem> items;

  @override
  State<AreaShell> createState() => _AreaShellState();
}

class _AreaShellState extends State<AreaShell>
    with SingleTickerProviderStateMixin {
  // Switching tabs fades the new one in, growing slightly (Material's
  // "fade through"); without it the swap felt abrupt (Hoàng 2026-11-16).
  late final _switch = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 220),
    value: 1,
  );
  late final _curve = CurvedAnimation(
    parent: _switch,
    curve: Curves.easeOutCubic,
  );

  @override
  void didUpdateWidget(AreaShell old) {
    super.didUpdateWidget(old);
    if (old.shell.currentIndex != widget.shell.currentIndex) {
      _switch.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _curve.dispose();
    _switch.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final shell = widget.shell;
    return Scaffold(
      extendBody: true,
      body: BottomInset(
        // The bar, its margins and the home indicator.
        value: Sizes.navBar + Space.md + MediaQuery.paddingOf(context).bottom,
        child: FadeTransition(
          key: const Key('shell.tabSwitch'),
          opacity: _curve,
          child: ScaleTransition(
            scale: Tween(begin: 0.97, end: 1.0).animate(_curve),
            child: shell,
          ),
        ),
      ),
      bottomNavigationBar: FloatingNavBar(
        items: widget.items,
        currentIndex: shell.currentIndex,
        onTap: (index) =>
            shell.goBranch(index, initialLocation: index == shell.currentIndex),
      ),
    );
  }
}
