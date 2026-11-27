// A voice clip's waveform: its loudness along its length, as levels 0–100
// (the backend keeps them on the clip, VOICE_WAVEFORM_PATTERN). Same
// rules as the app's lib/utils/waveform.dart.

// How many levels a recording sends; the backend takes up to 64.
export const VOICE_WAVEFORM_BARS = 48;

// A level in dBFS (0 = loudest) as 0–1; below -50 dB is room noise.
export function levelFromDecibels(dbfs: number): number {
  if (Number.isNaN(dbfs)) return 0;
  return Math.min(1, Math.max(0, (dbfs + 50) / 50));
}

// The microphone's level right now from an analyser's time-domain samples
// (-1..1): their RMS in dBFS, as 0–1.
export function levelFromSamples(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  const rms = Math.sqrt(sum / samples.length);
  return rms === 0 ? 0 : levelFromDecibels(20 * Math.log10(rms));
}

// The levels heard while recording (0–1, one every ~100 ms) in `bars`
// buckets, each the average of its samples, as whole 0–100.
export function waveformFromLevels(
  levels: number[],
  bars = VOICE_WAVEFORM_BARS,
): number[] {
  if (levels.length === 0) return [];
  const count = Math.min(bars, levels.length);
  return Array.from({ length: count }, (_, i) => {
    const start = Math.floor((i * levels.length) / count);
    const end = Math.max(start + 1, Math.floor(((i + 1) * levels.length) / count));
    let sum = 0;
    for (let j = start; j < end; j++) sum += levels[j];
    return Math.min(100, Math.max(0, Math.round((sum / (end - start)) * 100)));
  });
}

// For drawing: the clip's quietest level at the bottom and its loudest at
// the top, so speech stands out from the room's hum however loud the
// microphone ran. A clip that barely varies is drawn as it is.
export function normalizeWaveform(levels: number[], minSpread = 6): number[] {
  if (levels.length === 0) return levels;
  const low = Math.min(...levels);
  const high = Math.max(...levels);
  if (high - low < minSpread) return levels;
  return levels.map((level) => Math.round(((level - low) * 100) / (high - low)));
}

// The stored levels squeezed (or stretched) to `count` bars: the loudest
// level of each stretch, so short peaks stay seen.
export function fitWaveform(levels: number[], count: number): number[] {
  if (levels.length === 0 || count <= 0) return [];
  return Array.from({ length: count }, (_, i) => {
    const start = Math.floor((i * levels.length) / count);
    const end = Math.max(start + 1, Math.floor(((i + 1) * levels.length) / count));
    let peak = 0;
    for (let j = start; j < end && j < levels.length; j++) {
      peak = Math.max(peak, levels[j]);
    }
    return peak;
  });
}

// For a clip sent before waveforms were kept: bars that look like speech,
// always the same for the same clip.
export function placeholderWaveform(seed: number, bars = VOICE_WAVEFORM_BARS): number[] {
  let state = seed >>> 0 || 1;
  const next = () => {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Array.from({ length: bars }, (_, i) =>
    Math.round(25 + 55 * Math.abs(Math.sin((Math.PI * (i + 0.5)) / bars)) * next()),
  );
}
