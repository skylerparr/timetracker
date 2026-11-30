import { describe, expect, it } from 'vitest';
import { applyEvent, byName, replay } from '@client/lib/cache';
import { formatDuration, overlaps, presetRange } from '@client/lib/time';

type Item = { id: number; name: string };
const a: Item = { id: 1, name: 'alpha' };
const b: Item = { id: 2, name: 'Beta' };

describe('channel cache', () => {
  it('upserts created and updated records, keeping sort order', () => {
    let items: Item[] = [b];
    items = applyEvent(items, { op: 'created', data: a }, { sort: byName });
    expect(items.map((i) => i.name)).toEqual(['alpha', 'Beta']);
    items = applyEvent(items, { op: 'updated', data: { id: 1, name: 'zeta' } }, { sort: byName });
    expect(items.map((i) => i.name)).toEqual(['Beta', 'zeta']);
  });

  it('treats an update for an unknown record as an insert', () => {
    expect(applyEvent([], { op: 'updated', data: a })).toEqual([a]);
  });

  it('removes deleted records and ignores unknown deletes', () => {
    const items = [a, b];
    expect(applyEvent(items, { op: 'deleted', data: a })).toEqual([b]);
    expect(applyEvent(items, { op: 'deleted', data: { id: 9, name: 'x' } })).toBe(items);
  });

  it('drops records that stop matching the filter', () => {
    const filter = (i: Item) => i.name.startsWith('a');
    expect(applyEvent([a], { op: 'updated', data: { id: 1, name: 'moved' } }, { filter })).toEqual([]);
    expect(applyEvent([], { op: 'created', data: b }, { filter })).toEqual([]);
  });

  it('replays events received during the fetch on top of the result', () => {
    const items = replay([a], [
      { op: 'created', data: b },
      { op: 'created', data: a }, // already in the fetch: idempotent
      { op: 'deleted', data: a },
    ]);
    expect(items).toEqual([b]);
  });
});

describe('time helpers', () => {
  it('formats durations', () => {
    expect(formatDuration(59_000)).toBe('0m');
    expect(formatDuration(65 * 60_000)).toBe('1h 05m');
    expect(formatDuration(3_725_000, 'clock')).toBe('1:02:05');
  });

  it('uses the server overlap rule', () => {
    const range = { from: '2026-01-12T00:00:00.000Z', to: '2026-01-13T00:00:00.000Z' };
    expect(overlaps({ startedAt: '2026-01-11T23:00:00.000Z', endedAt: '2026-01-12T01:00:00.000Z' }, range)).toBe(true);
    expect(overlaps({ startedAt: '2026-01-11T22:00:00.000Z', endedAt: '2026-01-12T00:00:00.000Z' }, range)).toBe(false);
    expect(overlaps({ startedAt: '2026-01-12T05:00:00.000Z', endedAt: null }, range)).toBe(true);
  });

  it('builds Monday-based week ranges', () => {
    const { from, to } = presetRange('thisWeek', new Date(2026, 0, 14, 15)); // Wednesday
    expect(new Date(from)).toEqual(new Date(2026, 0, 12));
    expect(new Date(to)).toEqual(new Date(2026, 0, 19));
  });
});
