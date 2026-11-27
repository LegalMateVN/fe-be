import { fitWaveform, normalizeWaveform } from "@/lib/waveform";
import { cn } from "@/lib/utils";

// A voice clip's waveform as rounded vertical bars in the current text
// colour: the part already played solid, the rest faded. `live` draws the
// recorder's levels as they come, newest on the right, unstretched.
export function WaveformBars({
  levels,
  bars,
  progress = 1,
  live = false,
  className,
  testId,
}: {
  levels: number[];
  bars: number;
  progress?: number;
  live?: boolean;
  className?: string;
  testId?: string;
}) {
  const shown = normalizeWaveform(
    live ? levels.slice(-bars) : fitWaveform(levels, bars),
  );
  return (
    <span
      aria-hidden
      data-testid={testId}
      className={cn(
        "flex h-7 items-center gap-[2px]",
        live ? "justify-end" : "justify-between",
        className,
      )}
    >
      {shown.map((level, i) => (
        <span
          key={i}
          data-level={level}
          className={cn(
            "w-[3px] shrink-0 rounded-full bg-current",
            (i + 0.5) / shown.length <= progress ? "" : "opacity-35",
          )}
          // The quietest bar is still a dot, so silence reads as a line.
          style={{ height: `calc(3px + (100% - 3px) * ${level / 100})` }}
        />
      ))}
    </span>
  );
}
