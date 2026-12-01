import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'arc_band_painter.dart';
import 'arc_service_item.dart';
import 'quick_actions_card.dart';

// The home's services on a curve, the layout of Tammi's home: a band with
// an arched top edge where the red header fades, the services riding along
// the arc in an endless swipeable row, the one in the middle raised into a
// hump and drawn larger in red. Tapping any service runs it; "See all"
// below opens them all in a sheet.
//
// It spans the whole screen width, out of the page's side margins.
class ArcServiceCarousel extends StatefulWidget {
  const ArcServiceCarousel({
    super.key,
    required this.actions,
    required this.onSeeAll,
    this.initialIndex = 0,
  });

  final List<QuickAction> actions;
  final VoidCallback onSeeAll;
  // The service in the middle at first.
  final int initialIndex;

  // Each service's share of the screen width.
  static const viewportFraction = 0.23;
  static const height = 200.0;

  @override
  State<ArcServiceCarousel> createState() => _ArcServiceCarouselState();
}

class _ArcServiceCarouselState extends State<ArcServiceCarousel> {
  // Far enough from 0 that nobody swipes to the start.
  static const _loops = 1000;
  // The well grows to this times _wellSize in the middle and shrinks to
  // _minScale two steps away.
  static const _wellSize = 52.0;
  static const _maxScale = 1.25;
  static const _minScale = 0.85;
  // Wells sit this far below the arc; the middle one is lifted into the
  // hump by _lift.
  static const _belowArc = 42.0;
  static const _lift = 30.0;
  static const _seeAllTop = 164.0;

  late final PageController _controller = PageController(
    viewportFraction: ArcServiceCarousel.viewportFraction,
    initialPage: _loops * widget.actions.length + widget.initialIndex,
  );

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  double get _page {
    final position = _controller.hasClients ? _controller.position : null;
    return position != null && position.haveDimensions
        ? _controller.page!
        : _controller.initialPage.toDouble();
  }

  Widget _item(int index, ArcBandGeometry geometry, double extent) {
    final d = index - _page;
    final distance = d.abs();
    final emphasis = (1 - distance).clamp(0.0, 1.0);
    final scale =
        _maxScale - (_maxScale - _minScale) * math.min(distance, 2) / 2;
    final wellSize = _wellSize * scale;
    final center =
        geometry.arcTop +
        geometry.arcDrop(d * extent) +
        _belowArc -
        _lift * emphasis;
    return Opacity(
      // Fade the ones going off the edges a little.
      opacity: 1 - 0.35 * (distance - 1).clamp(0.0, 1.0),
      child: ArcServiceItem(
        action: widget.actions[index % widget.actions.length],
        wellSize: wellSize,
        wellCenterY: center,
        emphasis: emphasis,
        width: extent - Space.xxs,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final width = MediaQuery.sizeOf(context).width;
    final geometry = ArcBandGeometry(width: width);
    final extent = width * ArcServiceCarousel.viewportFraction;
    final theme = Theme.of(context);

    return SizedBox(
      height: ArcServiceCarousel.height,
      child: OverflowBox(
        minWidth: width,
        maxWidth: width,
        child: Stack(
          children: [
            Positioned.fill(
              child: CustomPaint(
                painter: ArcBandPainter(
                  geometry: geometry,
                  color: p.background,
                  shadowColor: Shadows.floating.first.color,
                ),
              ),
            ),
            Positioned.fill(
              child: PageView.builder(
                key: const Key('home.services'),
                controller: _controller,
                itemBuilder: (context, index) => AnimatedBuilder(
                  animation: _controller,
                  builder: (context, _) => _item(index, geometry, extent),
                ),
              ),
            ),
            Positioned(
              top: _seeAllTop,
              left: 0,
              right: 0,
              child: Center(
                child: TextButton(
                  key: const Key('home.services.seeAll'),
                  onPressed: widget.onSeeAll,
                  style: TextButton.styleFrom(
                    foregroundColor: p.brand,
                    visualDensity: VisualDensity.compact,
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        AppLocalizations.of(context).seeAll,
                        style: theme.textTheme.labelLarge?.copyWith(
                          color: p.brand,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const Icon(Icons.chevron_right_rounded, size: 18),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
