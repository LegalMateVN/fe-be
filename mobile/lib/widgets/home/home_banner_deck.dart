import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../theme/tokens/dimens.dart';
import 'home_promo_card.dart';

// The home header's banners as a deck of cards, like Tammi's: the next card
// peeks out under the front one, and a sideways swipe (either way) throws
// the front card off, tilting, while the next one rises into its place. The
// deck loops.
class HomeBannerDeck extends StatefulWidget {
  const HomeBannerDeck({super.key, required this.banners});

  final List<HomeBanner> banners;

  @override
  State<HomeBannerDeck> createState() => _HomeBannerDeckState();
}

class _HomeBannerDeckState extends State<HomeBannerDeck>
    with SingleTickerProviderStateMixin {
  // How far each card behind sits below the one in front, and how much
  // smaller it is.
  static const _peek = 12.0;
  static const _shrink = 0.06;

  late final AnimationController _ctrl = AnimationController(vsync: this)
    ..addListener(() => setState(() => _dx = _anim?.value ?? _dx));
  Animation<double>? _anim;

  int _front = 0;
  double _dx = 0;

  int get _count => widget.banners.length;

  @override
  void didUpdateWidget(HomeBannerDeck old) {
    super.didUpdateWidget(old);
    if (_count > 0) _front %= _count;
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  void _animateTo(
    double target,
    Duration duration,
    Curve curve, {
    VoidCallback? then,
  }) {
    _anim = Tween(
      begin: _dx,
      end: target,
    ).animate(CurvedAnimation(parent: _ctrl, curve: curve));
    _ctrl
      ..duration = duration
      ..forward(from: 0).whenCompleteOrCancel(() {
        if (then != null && mounted) setState(then);
      });
  }

  void _onDragUpdate(DragUpdateDetails d) {
    if (_count < 2) return;
    _ctrl.stop();
    setState(() => _dx += d.delta.dx);
  }

  void _onDragEnd(DragEndDetails d, double width) {
    if (_count < 2) return;
    final v = d.velocity.pixelsPerSecond.dx;
    final flung = v.abs() > 700 && v.sign == _dx.sign;
    if (_dx.abs() > width * 0.25 || flung) {
      _animateTo(
        _dx.sign * width * 1.3,
        const Duration(milliseconds: 240),
        Curves.easeIn,
        then: () {
          _front = (_front + 1) % _count;
          _dx = 0;
          _anim = null;
        },
      );
    } else {
      _animateTo(0, const Duration(milliseconds: 260), Curves.easeOutBack);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_count == 0) return const SizedBox.shrink();
    return LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth;
        // 0 at rest, 1 once the front card is far enough to be thrown.
        final t = (_dx.abs() / (width * 0.6)).clamp(0.0, 1.0);
        final depths = math.min(_count, 3);
        return Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(
              height: HomePromoCard.height + _peek,
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  for (var d = depths - 1; d >= 0; d--) _card(d, t, width),
                ],
              ),
            ),
            if (_count > 1) ...[
              const SizedBox(height: Space.sm),
              _Dots(count: _count, current: _front),
            ],
          ],
        );
      },
    );
  }

  Widget _card(int depth, double t, double width) {
    final index = (_front + depth) % _count;
    final card = HomePromoCard(banner: widget.banners[index]);
    if (depth == 0) {
      return Positioned(
        key: ValueKey('banner.$index'),
        left: 0,
        right: 0,
        top: 0,
        child: GestureDetector(
          behavior: HitTestBehavior.translucent,
          onHorizontalDragUpdate: _onDragUpdate,
          onHorizontalDragEnd: (d) => _onDragEnd(d, width),
          child: Transform(
            alignment: Alignment.bottomCenter,
            transform: Matrix4.translationValues(_dx, 0, 0)
              ..rotateZ(_dx / width * 0.18),
            child: card,
          ),
        ),
      );
    }
    // Cards behind move up a step as the front one leaves.
    final e = depth - t;
    return Positioned(
      key: ValueKey('banner.$index'),
      left: 0,
      right: 0,
      top: 0,
      child: IgnorePointer(
        child: ExcludeSemantics(
          child: Opacity(
            // Only one card shows behind at rest; the third fades in.
            opacity: depth >= 2 ? t : 1,
            child: Transform(
              // Shrunk about its bottom edge, then pushed down so that
              // edge shows under the card in front.
              alignment: Alignment.bottomCenter,
              transform: Matrix4.translationValues(0, _peek * e, 0)
                ..scaleByDouble(1 - _shrink * e, 1 - _shrink * e, 1, 1),
              child: card,
            ),
          ),
        ),
      ),
    );
  }
}

class _Dots extends StatelessWidget {
  const _Dots({required this.count, required this.current});

  final int count;
  final int current;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisAlignment: MainAxisAlignment.center,
    children: [
      for (var i = 0; i < count; i++)
        AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          margin: const EdgeInsets.symmetric(horizontal: 3),
          width: i == current ? 18 : 6,
          height: 6,
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: i == current ? 1 : 0.5),
            borderRadius: BorderRadius.circular(Radii.pill),
          ),
        ),
    ],
  );
}
