import { useEffect, useState } from 'react';
import { serverClock } from '../lib/clock';

/** Server-corrected "now" (epoch ms) that re-renders every `intervalMs` while `active`. */
export function useNow(intervalMs = 1000, active = true): number {
  const [now, setNow] = useState(() => serverClock.now());
  useEffect(() => {
    if (!active) return;
    setNow(serverClock.now());
    const id = setInterval(() => setNow(serverClock.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs, active]);
  return now;
}
