"use client";

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

import { TableHead } from "@/components/ui/table";
import { cn } from "@/lib/utils";

interface SortableTableHeadProps {
  label: React.ReactNode;
  /** false = column is not the active sort key. */
  sorted: "asc" | "desc" | false;
  onClick: () => void;
  className?: string;
  style?: React.CSSProperties;
  /**
   * When set, renders a drag handle on the column's right edge. Reports the
   * new width (px) continuously while dragging — the caller owns the width
   * state, this component only reads the starting width off the live DOM
   * node so it doesn't need it passed in.
   */
  onResize?: (width: number) => void;
  /** Fired once on mouseup with the final width — use this to persist. */
  onResizeEnd?: (width: number) => void;
  resizeMin?: number;
  resizeMax?: number;
}

// 1st click: sort ascending, 2nd click: sort descending, 3rd click: clear
// sort — the tri-state logic lives at the call site (each page manages
// its own state), this component only handles the display.
export function SortableTableHead({
  label,
  sorted,
  onClick,
  className,
  style,
  onResize,
  onResizeEnd,
  resizeMin = 120,
  resizeMax = 640,
}: SortableTableHeadProps) {
  const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown;

  const handleResizeStart = (e: React.MouseEvent<HTMLSpanElement>) => {
    if (!onResize) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth =
      e.currentTarget.parentElement?.getBoundingClientRect().width ?? resizeMin;
    let latestWidth = startWidth;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      latestWidth = Math.min(
        resizeMax,
        Math.max(resizeMin, startWidth + (moveEvent.clientX - startX)),
      );
      onResize(latestWidth);
    };
    const handleMouseUp = () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      onResizeEnd?.(latestWidth);
    };
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  return (
    <TableHead className={cn(onResize && "relative", className)} style={style}>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "-ml-1.5 inline-flex items-center gap-1 rounded px-1.5 py-1 transition-colors hover:bg-muted",
          sorted ? "text-foreground" : "text-muted-foreground hover:text-foreground",
        )}
      >
        {label}
        <Icon className={cn("size-3.5", sorted ? "opacity-100" : "opacity-40")} />
      </button>
      {onResize && (
        <span
          onMouseDown={handleResizeStart}
          className="absolute right-0 top-0 h-full w-2 cursor-col-resize touch-none select-none hover:bg-primary/30 active:bg-primary/50"
        />
      )}
    </TableHead>
  );
}
