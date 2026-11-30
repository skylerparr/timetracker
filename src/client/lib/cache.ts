import type { EventOp } from '@shared/ws';

/** A record cached by a list channel. */
export interface Keyed {
  id: number;
}

export interface ListEvent<T extends Keyed> {
  op: EventOp;
  data: T;
}

export interface CacheOptions<T> {
  /** Items failing the filter are removed / not inserted (e.g. outside a date range). */
  filter?: (item: T) => boolean;
  sort?: (a: T, b: T) => number;
}

/** Applies one channel event to a list. Pure: returns a new array when something changed. */
export function applyEvent<T extends Keyed>(items: T[], event: ListEvent<T>, opts: CacheOptions<T> = {}): T[] {
  const index = items.findIndex((i) => i.id === event.data.id);
  if (event.op === 'deleted' || (opts.filter && !opts.filter(event.data))) {
    return index === -1 ? items : items.filter((_, i) => i !== index);
  }
  const next = index === -1 ? [...items, event.data] : items.map((item, i) => (i === index ? event.data : item));
  return opts.sort ? next.sort(opts.sort) : next;
}

/**
 * Builds the cache from a fetch result plus events received while the fetch
 * was in flight. Events are idempotent upserts/removals, so replaying ones the
 * fetch already reflects is harmless, and order is preserved.
 */
export function replay<T extends Keyed>(fetched: T[], pending: ListEvent<T>[], opts: CacheOptions<T> = {}): T[] {
  let items = opts.filter ? fetched.filter(opts.filter) : [...fetched];
  if (opts.sort) items.sort(opts.sort);
  for (const event of pending) items = applyEvent(items, event, opts);
  return items;
}

export const byName = <T extends { name: string }>(a: T, b: T) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
