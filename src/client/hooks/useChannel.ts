import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChannelData, ListChannel } from '@shared/ws';
import { socket } from '../api/socket';
import { replay, applyEvent, type CacheOptions, type ListEvent } from '../lib/cache';

export interface ChannelState<T> {
  items: T[];
  loading: boolean;
  error: unknown;
  refetch: () => void;
}

export interface UseChannelOptions<T> extends CacheOptions<T> {
  /** Change to refetch (e.g. a serialized date range). */
  key?: string;
}

/**
 * Live collection for a list channel. Subscribes first, then fetches, replays
 * events that arrived during the fetch, applies later events as they come,
 * and refetches whenever the subscription is (re)confirmed after a reconnect.
 */
export function useChannel<C extends ListChannel>(
  channel: C,
  fetcher: () => Promise<ChannelData[C][]>,
  options: UseChannelOptions<ChannelData[C]> = {},
): ChannelState<ChannelData[C]> {
  type T = ChannelData[C];
  const [state, setState] = useState<Omit<ChannelState<T>, 'refetch'>>({ items: [], loading: true, error: null });
  const latest = useRef({ fetcher, options });
  latest.current = { fetcher, options };
  const reload = useRef<() => void>(() => {});

  useEffect(() => {
    let cancelled = false;
    let seq = 0;
    let buffer: ListEvent<T>[] | null = null;
    const cacheOpts = (): CacheOptions<T> => ({
      filter: latest.current.options.filter,
      sort: latest.current.options.sort,
    });

    const load = async () => {
      const mine = ++seq;
      buffer ??= [];
      setState((s) => ({ ...s, loading: true }));
      try {
        const data = await latest.current.fetcher();
        if (cancelled || mine !== seq) return;
        const pending = buffer;
        buffer = null;
        setState({ items: replay(data, pending, cacheOpts()), loading: false, error: null });
      } catch (error) {
        if (cancelled || mine !== seq) return;
        buffer = null;
        setState((s) => ({ ...s, loading: false, error }));
      }
    };
    reload.current = () => void load();

    const unsubscribe = socket.subscribe(
      channel,
      (msg) => {
        const event = { op: msg.op, data: msg.data as T };
        if (buffer) buffer.push(event);
        else setState((s) => ({ ...s, items: applyEvent(s.items, event, cacheOpts()) }));
      },
      () => void load(),
    );
    void load();

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [channel, options.key]);

  const refetch = useCallback(() => reload.current(), []);
  return { ...state, refetch };
}
