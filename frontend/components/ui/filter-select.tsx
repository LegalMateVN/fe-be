"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface FilterSelectOption {
  value: string;
  label: React.ReactNode;
}

interface FilterSelectProps {
  /**
   * The filter's name (e.g. "Status"). Shown right inside the trigger
   * while at the default value ("all"), instead of a separate label next
   * to the select.
   */
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  /** The list of options; must include one item with value="all" as the default/reset value. */
  options: FilterSelectOption[];
  className?: string;
}

// Base UI's <Select.Value> falls back to printing the raw value string when
// no `items` map is registered on the root, so we look up the label ourselves
// and pass it as children instead of relying on that fallback.
export function FilterSelect({
  label,
  value,
  onValueChange,
  options,
  className,
}: FilterSelectProps) {
  const selectedOption = options.find((option) => option.value === value);
  const triggerLabel = value === "all" ? label : selectedOption?.label;

  return (
    <Select value={value} onValueChange={(next) => onValueChange(next as string)}>
      <SelectTrigger className={cn("w-40", className)}>
        <SelectValue>{triggerLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
