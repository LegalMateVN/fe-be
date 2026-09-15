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
}

// 1st click: sort ascending, 2nd click: sort descending, 3rd click: clear
// sort — the tri-state logic lives at the call site (each page manages
// its own state), this component only handles the display.
export function SortableTableHead({
  label,
  sorted,
  onClick,
  className,
}: SortableTableHeadProps) {
  const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown;

  return (
    <TableHead className={className}>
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
    </TableHead>
  );
}
