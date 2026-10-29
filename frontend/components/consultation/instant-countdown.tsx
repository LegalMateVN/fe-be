"use client";

import { useEffect, useState } from "react";

// Time left until an instant request's respondBy, as "m:ss", ticking every
// second. Shows `whenOver` once it has run out — the request is expired by
// the backend a few seconds later, and the page picks that up.
export function InstantCountdown({
  respondBy,
  whenOver,
}: {
  respondBy: string;
  whenOver: React.ReactNode;
}) {
  const deadline = new Date(respondBy).getTime();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  if (seconds === 0) return <>{whenOver}</>;
  return (
    <span data-testid="instant-countdown" className="font-semibold tabular-nums">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}
