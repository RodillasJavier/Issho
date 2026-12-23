/**
 * src/hooks/useNow.ts
 *
 * The current time, re-read on an interval, for countdowns and "today".
 */
import { useEffect, useState } from "react";

/** @returns epoch milliseconds, at most `intervalMs` old */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, intervalMs);
    // Browsers all but stop timers in a background tab.
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [intervalMs]);

  return now;
}
