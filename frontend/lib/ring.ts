// The sound an incoming instant request makes (phase2-data-model.md §4,
// "Luồng tư vấn ngay").
//
// Synthesised rather than loaded from a file: it is two short beeps, and
// an audio asset would have to be fetched (and could fail) exactly when
// the lawyer has two minutes to answer.
//
// Browsers refuse to start audio before the page has been interacted
// with. A lawyer looking at their portal has almost always clicked
// something, and when they have not, the dialog and its countdown still
// show — so a refused ring is ignored, never surfaced as an error.
const BEEPS = [
  { at: 0, frequency: 880 },
  { at: 0.28, frequency: 1180 },
];
const BEEP_SECONDS = 0.18;
const PEAK_GAIN = 0.18;

type AudioContextCtor = typeof AudioContext;

function audioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const candidate =
    window.AudioContext ??
    (window as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
  return candidate ?? null;
}

export function playRing(): void {
  const Ctor = audioContextCtor();
  if (!Ctor) return;
  try {
    const context = new Ctor();
    for (const beep of BEEPS) {
      const start = context.currentTime + beep.at;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = beep.frequency;
      // Ramped instead of switched on and off, which would click.
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(PEAK_GAIN, start + 0.02);
      gain.gain.linearRampToValueAtTime(0, start + BEEP_SECONDS);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + BEEP_SECONDS);
    }
    const last = BEEPS[BEEPS.length - 1];
    window.setTimeout(
      () => void context.close().catch(() => undefined),
      (last.at + BEEP_SECONDS) * 1000 + 100,
    );
  } catch {
    // Audio is blocked or unavailable: the dialog is the real alert.
  }
}
