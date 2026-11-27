import 'package:flutter/material.dart';

import 'tab_reselect.dart';

// The tab pages of a StatefulShellRoute, switched with a sideways slide like
// a pushed page: a tab to the right comes in from the right, one to the left
// from the left, and the page it covers drifts a little the other way. Every
// tab stays mounted (like IndexedStack), so each keeps its scroll and state.
class SlidingBranches extends StatefulWidget {
  const SlidingBranches({
    super.key,
    required this.currentIndex,
    required this.children,
  });

  final int currentIndex;
  final List<Widget> children;

  static const duration = Duration(milliseconds: 320);

  @override
  State<SlidingBranches> createState() => _SlidingBranchesState();
}

class _SlidingBranchesState extends State<SlidingBranches>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl = AnimationController(
    vsync: this,
    duration: SlidingBranches.duration,
    value: 1,
  );
  late final Animation<double> _t = CurvedAnimation(
    parent: _ctrl,
    curve: Curves.easeOutCubic,
  );

  // The tab sliding out, while the animation runs.
  int? _previous;

  @override
  void didUpdateWidget(SlidingBranches old) {
    super.didUpdateWidget(old);
    if (old.currentIndex != widget.currentIndex) {
      _previous = old.currentIndex;
      _ctrl.forward(from: 0).whenCompleteOrCancel(() {
        if (mounted) setState(() => _previous = null);
      });
    }
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final current = widget.currentIndex;
    final previous = _previous;
    // 1 when the new tab is to the right of the old one, -1 to the left.
    final dir = previous == null || current > previous ? 1.0 : -1.0;
    return AnimatedBuilder(
      animation: _t,
      // The new tab is painted last so it slides over the old one. Keys
      // keep each tab's state when the paint order changes.
      builder: (context, _) => Stack(
        children: [
          for (var i = 0; i < widget.children.length; i++)
            if (i != current && i != previous) _page(i, current, previous, dir),
          if (previous != null) _page(previous, current, previous, dir),
          _page(current, current, previous, dir),
        ],
      ),
    );
  }

  Widget _page(int i, int current, int? previous, double dir) {
    final visible = i == current || i == previous;
    Offset offset = Offset.zero;
    if (previous != null && i == current) {
      offset = Offset(dir * (1 - _t.value), 0);
    } else if (previous != null && i == previous) {
      offset = Offset(-dir * 0.3 * _t.value, 0);
    }
    return Positioned.fill(
      key: ValueKey(i),
      child: Offstage(
        offstage: !visible,
        child: TickerMode(
          enabled: visible,
          child: IgnorePointer(
            // No taps on either page until the slide settles.
            ignoring: previous != null,
            child: FractionalTranslation(
              translation: offset,
              child: TabBranch(index: i, child: widget.children[i]),
            ),
          ),
        ),
      ),
    );
  }
}
