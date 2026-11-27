import 'dart:math' as math;

// A voice clip's waveform: its loudness along its length, as levels 0–100
// (the backend keeps them on the clip, VOICE_WAVEFORM_PATTERN).

// How many levels a recording sends; the backend takes up to 64.
const voiceWaveformBars = 48;

// The recorder's level in dBFS (0 = loudest, about -160 = silence) as 0–1.
// Below -50 dB is room noise: drawn as the flattest bar.
double levelFromDecibels(double dbfs) {
  if (dbfs.isNaN) return 0;
  return ((dbfs + 50) / 50).clamp(0.0, 1.0);
}

// The levels heard while recording (0–1, one every ~100 ms) in `bars`
// buckets, each the average of its samples, as whole 0–100. A clip shorter
// than `bars` samples keeps one bar per sample.
List<int> waveformFromLevels(
  List<double> levels, {
  int bars = voiceWaveformBars,
}) {
  if (levels.isEmpty) return const [];
  final count = math.min(bars, levels.length);
  return [
    for (var i = 0; i < count; i++)
      () {
        final start = i * levels.length ~/ count;
        final end = math.max(start + 1, (i + 1) * levels.length ~/ count);
        var sum = 0.0;
        for (var j = start; j < end; j++) {
          sum += levels[j];
        }
        return (sum / (end - start) * 100).round().clamp(0, 100);
      }(),
  ];
}

// For drawing: the clip's quietest level at the bottom and its loudest at
// the top, so speech stands out from the room's hum however loud the
// microphone ran. The stored levels stay as heard; a clip that barely
// varies (under `minSpread`) is drawn as it is rather than blown up.
List<int> normalizeWaveform(List<int> levels, {int minSpread = 6}) {
  if (levels.isEmpty) return levels;
  final low = levels.reduce(math.min);
  final high = levels.reduce(math.max);
  if (high - low < minSpread) return levels;
  return [
    for (final level in levels) ((level - low) * 100 / (high - low)).round(),
  ];
}

// The stored levels squeezed (or stretched) to the `count` bars that fit
// the bubble: the loudest level of each stretch, so short peaks stay seen.
List<int> fitWaveform(List<int> levels, int count) {
  if (levels.isEmpty || count <= 0) return const [];
  return [
    for (var i = 0; i < count; i++)
      () {
        final start = i * levels.length ~/ count;
        final end = math.max(start + 1, (i + 1) * levels.length ~/ count);
        var peak = 0;
        for (var j = start; j < end && j < levels.length; j++) {
          peak = math.max(peak, levels[j]);
        }
        return peak;
      }(),
  ];
}

// For a clip sent before waveforms were kept: bars that look like speech,
// always the same for the same clip, never claimed to be its real sound.
List<int> placeholderWaveform(int seed, {int bars = voiceWaveformBars}) {
  final random = math.Random(seed);
  return [
    for (var i = 0; i < bars; i++)
      (25 +
              55 *
                  math.sin(math.pi * (i + 0.5) / bars).abs() *
                  random.nextDouble())
          .round(),
  ];
}
