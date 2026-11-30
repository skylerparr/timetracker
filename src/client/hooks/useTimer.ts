import { useCallback, useEffect, useMemo, useState } from 'react';
import type { TimerStart, TimerState } from '@shared/schemas';
import { call } from '../api/rpc';
import { socket } from '../api/socket';
import { serverClock } from '../lib/clock';

export interface TimerApi {
  state: TimerState | null;
  loading: boolean;
  error: unknown;
  start: (input: TimerStart) => Promise<void>;
  stop: () => Promise<void>;
}

/** Keeps the newer of two states (events and fetches can arrive out of order). */
const newer = (current: TimerState | null, next: TimerState) =>
  !current || next.serverNow >= current.serverNow ? next : current;

/** Live view of the single server-side timer via the `timer` channel. */
export function useTimer(): TimerApi {
  const [state, setState] = useState<TimerState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const accept = useCallback((next: TimerState) => {
    serverClock.sync(next.serverNow);
    setState((current) => newer(current, next));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const next = await call('timer.current', {});
        if (!cancelled) {
          accept(next);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    const unsubscribe = socket.subscribe(
      'timer',
      (msg) => {
        if (msg.channel === 'timer') accept(msg.data);
      },
      () => void load(),
    );
    void load();
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [accept]);

  // The RPC responses update state immediately; the channel event confirms it.
  const start = useCallback(
    async (input: TimerStart) => {
      const { started } = await call('timer.start', input);
      accept({ running: started, serverNow: started.startedAt });
    },
    [accept],
  );

  const stop = useCallback(async () => {
    const { stopped } = await call('timer.stop', {});
    if (stopped?.endedAt) accept({ running: null, serverNow: stopped.endedAt });
  }, [accept]);

  return useMemo(() => ({ state, loading, error, start, stop }), [state, loading, error, start, stop]);
}
