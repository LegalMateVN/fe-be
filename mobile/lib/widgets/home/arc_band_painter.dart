import 'dart:math' as math;

import 'package:flutter/material.dart';

// The shape of the home's curved service band: a wide convex arc (highest
// in the middle, lower at the sides) with a round hump behind the centre
// item. The carousel places its items along the same arc.
@immutable
class ArcBandGeometry {
  const ArcBandGeometry({
    required this.width,
    this.radius = 560,
    this.arcTop = 40,
    this.humpHeight = 26,
    this.humpWidth = 58,
  });

  final double width;
  // Radius of the circle the arc is cut from: larger is flatter.
  final double radius;
  // Where the arc's top edge is in the middle, before the hump.
  final double arcTop;
  final double humpHeight;
  // How far the hump spreads to each side (a bell curve's width).
  final double humpWidth;

  // How far below the middle the arc is, `dx` away from the centre.
  double arcDrop(double dx) {
    final x = dx.abs().clamp(0.0, radius);
    return radius - math.sqrt(radius * radius - x * x);
  }

  // The top edge of the band at `x`, hump included.
  double edgeY(double x) {
    final dx = x - width / 2;
    final hump = humpHeight * math.exp(-(dx * dx) / (humpWidth * humpWidth));
    return arcTop + arcDrop(dx) - hump;
  }
}

// Fills the page background below the arc, so the band reads against the
// red header fading above it, with a soft shadow along the edge.
class ArcBandPainter extends CustomPainter {
  const ArcBandPainter({
    required this.geometry,
    required this.color,
    required this.shadowColor,
  });

  final ArcBandGeometry geometry;
  final Color color;
  final Color shadowColor;

  static const _step = 2.0;

  @override
  void paint(Canvas canvas, Size size) {
    final edge = Path()..moveTo(0, geometry.edgeY(0));
    for (var x = _step; x < size.width; x += _step) {
      edge.lineTo(x, geometry.edgeY(x));
    }
    edge.lineTo(size.width, geometry.edgeY(size.width));

    canvas.drawPath(
      edge.shift(const Offset(0, -2)),
      Paint()
        ..color = shadowColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = 10
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 8),
    );

    final band = Path.from(edge)
      ..lineTo(size.width, size.height)
      ..lineTo(0, size.height)
      ..close();
    canvas.drawPath(band, Paint()..color = color);
  }

  @override
  bool shouldRepaint(ArcBandPainter old) =>
      old.color != color ||
      old.shadowColor != shadowColor ||
      old.geometry.width != geometry.width;
}
