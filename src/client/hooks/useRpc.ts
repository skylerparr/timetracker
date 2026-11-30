import { useCallback, useEffect, useRef, useState } from 'react';
import type { MethodInput, MethodName, MethodOutput } from '@shared/rpc';
import type { Channel } from '@shared/ws';
import { call } from '../api/rpc';
import { socket } from '../api/socket';

export interface QueryOptions {
  /** Refetch (debounced) when any of these channels emits. */
  refreshOn?: readonly Channel[];
  /** Optional polling interval, e.g. while a timer is running. */
  intervalMs?: number;
  debounceMs?: number;
}

/**
 * Server-computed data (e.g. reports) that is refetched when related
 * channels change. The server stays authoritative for every number shown.
 */
export function useQuery<N extends MethodName>(name: N, input: MethodInput<N>, opts: QueryOptions = {}) {
  const [data, setData] = useState<MethodOutput<N> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const key = JSON.stringify(input);
  const refreshKey = (opts.refreshOn ?? []).join(',');
  const reload = useRef<() => void>(() => {});

  useEffect(() => {
    let cancelled = false;
    let seq = 0;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      const mine = ++seq;
      setLoading(true);
      try {
        const result = await call(name, JSON.parse(key) as MethodInput<N>);
        if (cancelled || mine !== seq) return;
        setData(result);
        setError(null);
      } catch (e) {
        if (!cancelled && mine === seq) setError(e);
      } finally {
        if (!cancelled && mine === seq) setLoading(false);
      }
    };
    const scheduled = () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => void load(), opts.debounceMs ?? 250);
    };
    reload.current = () => void load();

    const unsubs = (refreshKey ? (refreshKey.split(',') as Channel[]) : []).map((c) =>
      socket.subscribe(c, scheduled, scheduled),
    );
    const interval = opts.intervalMs ? setInterval(() => void load(), opts.intervalMs) : undefined;
    void load();

    return () => {
      cancelled = true;
      clearTimeout(debounce);
      clearInterval(interval);
      unsubs.forEach((u) => u());
    };
  }, [name, key, refreshKey, opts.intervalMs, opts.debounceMs]);

  const refetch = useCallback(() => reload.current(), []);
  return { data, loading, error, refetch };
}

/**
 * Wraps an async action with pending/error state for buttons and forms.
 * `run` never throws: it resolves to true on success, false on failure.
 */
export function useAction<A extends unknown[]>(fn: (...args: A) => Promise<unknown>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const run = useCallback(async (...args: A): Promise<boolean> => {
    setPending(true);
    setError(null);
    try {
      await fnRef.current(...args);
      return true;
    } catch (e) {
      setError(e);
      return false;
    } finally {
      setPending(false);
    }
  }, []);

  const reset = useCallback(() => setError(null), []);
  return { run, pending, error, reset };
}
