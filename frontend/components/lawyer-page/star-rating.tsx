import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

// Five stars filled up to `value` (fractions too: 4.7 fills 70% of the
// fifth), drawn as a grey row with a clipped amber row on top. w-fit: the
// amber row's width is a share of this box, so the box must not stretch
// (as a flex-col child it would, and every rating would look full).
export function StarRating({
  value,
  className,
  label,
}: {
  value: number;
  className?: string;
  label?: string;
}) {
  const percent = Math.max(0, Math.min(5, value)) * 20;
  return (
    <span
      role="img"
      aria-label={label ?? `${value.toFixed(1)}/5`}
      className={cn("relative inline-flex w-fit shrink-0", className)}
    >
      <span className="flex gap-0.5 text-muted-foreground/25">
        {Array.from({ length: 5 }, (_, i) => (
          <Star key={i} className="size-[1em] fill-current" />
        ))}
      </span>
      <span
        className="absolute inset-y-0 left-0 flex gap-0.5 overflow-hidden text-amber-400"
        style={{ width: `${percent}%` }}
      >
        {Array.from({ length: 5 }, (_, i) => (
          <Star key={i} className="size-[1em] shrink-0 fill-current" />
        ))}
      </span>
    </span>
  );
}
