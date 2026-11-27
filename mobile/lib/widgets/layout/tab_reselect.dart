import 'package:flutter/material.dart';

// Tapping the tab that is already open, like most iOS apps: its page
// scrolls back to the top and loads its data again. Switching from another
// tab leaves the page as it was.
//
// AreaShell owns a TabReselect and fires it with the tab's index;
// SlidingBranches marks each tab's subtree with its index (TabBranch); a
// tab's page wraps itself in a TabReselectListener.
class TabReselect extends ChangeNotifier {
  int? _index;
  int? get index => _index;

  void fire(int index) {
    _index = index;
    notifyListeners();
  }
}

class TabReselectScope extends InheritedWidget {
  const TabReselectScope({
    super.key,
    required this.reselect,
    required super.child,
  });

  final TabReselect reselect;

  static TabReselect? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<TabReselectScope>()?.reselect;

  @override
  bool updateShouldNotify(TabReselectScope old) => reselect != old.reselect;
}

// Which tab a subtree belongs to.
class TabBranch extends InheritedWidget {
  const TabBranch({super.key, required this.index, required super.child});

  final int index;

  static int? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<TabBranch>()?.index;

  @override
  bool updateShouldNotify(TabBranch old) => index != old.index;
}

// A tab's page, told when its tab is tapped again. It scrolls `controller`
// (the route's PrimaryScrollController when null) to the top, then shows
// the pull-to-refresh spinner of `refreshKey`, which reloads; without that
// spinner on screen (loading, error or sign-in views) it calls `onReload`.
// Outside a tab, or under a page pushed over the tab, it does nothing.
class TabReselectListener extends StatefulWidget {
  const TabReselectListener({
    super.key,
    required this.child,
    this.controller,
    this.refreshKey,
    this.onReload,
  });

  final Widget child;
  final ScrollController? controller;
  final GlobalKey<RefreshIndicatorState>? refreshKey;
  final Future<void> Function()? onReload;

  static const scrollDuration = Duration(milliseconds: 350);

  @override
  State<TabReselectListener> createState() => _TabReselectListenerState();
}

class _TabReselectListenerState extends State<TabReselectListener> {
  TabReselect? _reselect;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final next = TabReselectScope.maybeOf(context);
    if (next != _reselect) {
      _reselect?.removeListener(_onReselect);
      _reselect = next?..addListener(_onReselect);
    }
  }

  @override
  void dispose() {
    _reselect?.removeListener(_onReselect);
    super.dispose();
  }

  Future<void> _onReselect() async {
    final index = TabBranch.maybeOf(context);
    if (index == null || _reselect?.index != index) return;
    // The tab's own page only, not one pushed over it.
    final route = ModalRoute.of(context);
    if (route != null && !(route.isCurrent && route.isFirst)) return;

    final scroll =
        widget.controller ?? PrimaryScrollController.maybeOf(context);
    if (scroll != null && scroll.hasClients) {
      final atTop = scroll.positions.every(
        (p) => p.pixels <= p.minScrollExtent,
      );
      if (!atTop) {
        await scroll.animateTo(
          0,
          duration: TabReselectListener.scrollDuration,
          curve: Curves.easeOutCubic,
        );
      }
    }
    if (!mounted) return;
    final refresh = widget.refreshKey?.currentState;
    if (refresh != null) {
      await refresh.show();
    } else {
      await widget.onReload?.call();
    }
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
