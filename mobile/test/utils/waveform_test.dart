import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/utils/waveform.dart';
import 'package:legalmate/widgets/messenger/waveform_bars.dart';

void main() {
  group('levelFromDecibels', () {
    test('maps -50..0 dBFS onto 0..1 and clamps the rest', () {
      expect(levelFromDecibels(0), 1);
      expect(levelFromDecibels(-25), 0.5);
      expect(levelFromDecibels(-50), 0);
      expect(levelFromDecibels(-160), 0);
      expect(levelFromDecibels(3), 1);
      expect(levelFromDecibels(double.nan), 0);
    });
  });

  group('waveformFromLevels', () {
    test('averages each bucket, as whole 0–100', () {
      // 8 samples into 4 bars: pairs averaged.
      expect(waveformFromLevels([0, 0.2, 0.4, 0.6, 1, 1, 0.1, 0.3], bars: 4), [
        10,
        50,
        100,
        20,
      ]);
    });

    test('keeps one bar per sample on a short clip', () {
      expect(waveformFromLevels([0.5, 1, 0]), [50, 100, 0]);
    });

    test('never sends more than the backend takes', () {
      final levels = List<double>.generate(1000, (i) => (i % 10) / 10);
      final bars = waveformFromLevels(levels);
      expect(bars, hasLength(voiceWaveformBars));
      expect(bars.every((b) => b >= 0 && b <= 100), isTrue);
      // A steady 0..0.9 ramp averages to 45 in every bucket of whole ramps.
      expect(waveformFromLevels(levels, bars: 10).toSet(), {45});
    });

    test('is empty when nothing was heard', () {
      expect(waveformFromLevels([]), isEmpty);
    });
  });

  group('fitWaveform', () {
    test('keeps each stretch loudest level when squeezing', () {
      expect(fitWaveform([10, 90, 20, 30, 100, 0], 3), [90, 30, 100]);
    });

    test('repeats levels when stretching, keeping the shape', () {
      expect(fitWaveform([10, 90], 4), [10, 10, 90, 90]);
    });
  });

  group('normalizeWaveform', () {
    test('stretches the clip from its quietest to its loudest', () {
      // A quiet room (31) and speech (46): the speech reaches the top.
      expect(normalizeWaveform([31, 46, 31, 38]), [0, 100, 0, 47]);
    });

    test('leaves a clip that barely varies as it is', () {
      expect(normalizeWaveform([40, 42, 41]), [40, 42, 41]);
      expect(normalizeWaveform([]), isEmpty);
    });
  });

  test('a placeholder is the same for the same clip, and in range', () {
    final a = placeholderWaveform(42);
    expect(placeholderWaveform(42), a);
    expect(placeholderWaveform(43), isNot(a));
    expect(a.every((b) => b >= 0 && b <= 100), isTrue);
  });

  testWidgets('bars are as tall as their level, played part solid', (
    tester,
  ) async {
    await tester.pumpWidget(
      const Directionality(
        textDirection: TextDirection.ltr,
        child: Center(
          child: SizedBox(
            // Exactly 4 bars of 3 + gap 2: 4 * 5 - 2.
            width: 18,
            child: WaveformBars(
              levels: [0, 100, 50, 100],
              color: Color(0xFF000000),
              progress: 0.5,
            ),
          ),
        ),
      ),
    );
    final painter =
        find.byType(CustomPaint).evaluate().last.widget as CustomPaint;
    final canvas = _RecordingCanvas();
    painter.painter!.paint(canvas, const Size(18, 28));
    expect(canvas.rects.map((r) => r.$1.left), [0, 5, 10, 15]);
    // Height: 3 (a dot) + 25 * level / 100.
    expect(canvas.rects.map((r) => r.$1.height), [3, 28, 15.5, 28]);
    // The first half has played.
    expect(canvas.rects.map((r) => r.$2.a), [
      1,
      1,
      closeTo(0.35, 0.01),
      closeTo(0.35, 0.01),
    ]);
  });
}

class _RecordingCanvas implements Canvas {
  final rects = <(Rect, Color)>[];

  @override
  void drawRRect(RRect rrect, Paint paint) =>
      rects.add((rrect.outerRect, paint.color));

  @override
  dynamic noSuchMethod(Invocation invocation) => null;
}
