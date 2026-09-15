import { useEffect, useState } from "react";

// Returns `value` delayed by `delayMs`, only updating once value has
// stopped changing for that long — used to defer filtering/API calls
// tied to a search box without slowing down displaying the characters
// the user is typing.
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debouncedValue;
}
