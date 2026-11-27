import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../utils/waveform.dart';

// A voice clip's waveform as rounded vertical bars: as many as fit the
// width, the part already played in `color`, the rest faded.
class WaveformBars extends StatelessWidget {
  const WaveformBars({
    super.key,
    required this.levels,
    required this.color,
    this.progress = 1,
    this.height = 28,
    this.barWidth = 3,
    this.gap = 2,
    this.alignEnd = false,
  });

  // 0–100 each.
  final List<int> levels;
  final Color color;
  // 0–1: how much of the clip has played.
  final double progress;
  final double height;
  final double barWidth;
  final double gap;
  // Live levels while recording: one bar per level as it came, the newest
  // at the right edge, the oldest dropping off the left — not stretched.
  final bool alignEnd;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      final count = math.max(
        1,
        ((constraints.maxWidth + gap) / (barWidth + gap)).floor(),
      );
      return CustomPaint(
        size: Size(constraints.maxWidth, height),
        painter: _WaveformPainter(
          bars: normalizeWaveform(
            alignEnd
                ? levels.sublist(math.max(0, levels.length - count))
                : fitWaveform(levels, count),
          ),
          offset: alignEnd
              ? constraints.maxWidth -
                    math.min(levels.length, count) * (barWidth + gap) +
                    gap
              : 0,
          color: color,
          progress: progress,
          barWidth: barWidth,
          gap: gap,
        ),
      );
    },
  );
}

class _WaveformPainter extends CustomPainter {
  _WaveformPainter({
    required this.bars,
    required this.offset,
    required this.color,
    required this.progress,
    required this.barWidth,
    required this.gap,
  });

  final List<int> bars;
  // Where the first bar starts.
  final double offset;
  final Color color;
  final double progress;
  final double barWidth;
  final double gap;

  @override
  void paint(Canvas canvas, Size size) {
    if (bars.isEmpty) return;
    final played = Paint()..color = color;
    final rest = Paint()..color = color.withValues(alpha: 0.35);
    // The quietest bar is still a dot, so silence reads as a line.
    final minHeight = barWidth;
    for (var i = 0; i < bars.length; i++) {
      final h = minHeight + (size.height - minHeight) * bars[i] / 100;
      final left = offset + i * (barWidth + gap);
      final rect = RRect.fromRectAndRadius(
        Rect.fromLTWH(left, (size.height - h) / 2, barWidth, h),
        Radius.circular(barWidth / 2),
      );
      final centre = (i + 0.5) / bars.length;
      canvas.drawRRect(rect, centre <= progress ? played : rest);
    }
  }

  @override
  bool shouldRepaint(_WaveformPainter old) =>
      old.progress != progress ||
      old.offset != offset ||
      old.color != color ||
      !_sameBars(old.bars, bars);

  static bool _sameBars(List<int> a, List<int> b) {
    if (a.length != b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return false;
    }
    return true;
  }
}
