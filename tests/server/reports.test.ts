import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { at, createTestApp, HOUR, MIN, type TestApp } from './helpers';

/** T0 is 2026-01-12T12:00Z. */
describe('reports', () => {
  let t: TestApp;
  let s: Awaited<ReturnType<TestApp['seed']>>;
  beforeEach(async () => {
    t = await createTestApp();
    s = await t.seed('Acme');
  });
  afterEach(() => t.close());

  const entry = (taskId: number, from: number, to: number) =>
    t.call('timeEntries.create', { taskId, startedAt: at(from), endedAt: at(to) });

  it('totals per project, clipped to the range, with running time up to now', async () => {
    const other = await t.seed('Beta');
    await entry(s.task.id, -3 * HOUR, -2 * HOUR); // 60 min, fully inside
    await entry(s.task.id, -6 * HOUR, -4 * HOUR); // 120 min, half inside (range starts at -5h)
    await entry(other.task.id, -2 * HOUR, -90 * MIN); // 30 min
    t.advance(-20 * MIN);
    await t.call('timer.start', { taskId: other.task.id }); // running since -20 min
    t.advance(20 * MIN);

    const report = await t.call('reports.byProject', { from: at(-5 * HOUR), to: at(HOUR) });
    expect(report.serverNow).toBe(at(0));
    expect(report.rows).toEqual([
      expect.objectContaining({ projectId: s.project.id, clientName: 'Acme', totalMs: 120 * MIN, entryCount: 2 }),
      expect.objectContaining({ projectId: other.project.id, clientName: 'Beta', totalMs: 50 * MIN, entryCount: 2 }),
    ]);
    expect(report.totalMs).toBe(170 * MIN);
  });

  it('excludes entries touching only the range edges and filters by client', async () => {
    const other = await t.seed('Beta');
    await entry(s.task.id, -3 * HOUR, -2 * HOUR);
    await entry(other.task.id, -2 * HOUR, -HOUR);
    const byClient = await t.call('reports.byProject', { from: at(-2 * HOUR), to: at(0), clientId: s.client.id });
    expect(byClient.rows).toEqual([]);
    expect(byClient.totalMs).toBe(0);
    const all = await t.call('reports.byProject', { from: at(-2 * HOUR), to: at(0) });
    expect(all.rows.map((r) => r.clientName)).toEqual(['Beta']);
  });

  it('buckets days in the requested UTC offset', async () => {
    // 2026-01-11T22:30Z → 23:30Z: Jan 11 in UTC, Jan 12 in UTC+2.
    await entry(s.task.id, -13.5 * HOUR, -12.5 * HOUR);
    // 2026-01-12T09:00Z → 10:00Z: Jan 12 everywhere.
    await entry(s.task.id, -3 * HOUR, -2 * HOUR);
    const range = { from: '2026-01-10T00:00:00.000Z', to: '2026-01-14T00:00:00.000Z' };

    const utc = await t.call('reports.byDay', range);
    expect(utc.rows).toEqual([
      { date: '2026-01-11', totalMs: HOUR, entryCount: 1 },
      { date: '2026-01-12', totalMs: HOUR, entryCount: 1 },
    ]);

    const plus2 = await t.call('reports.byDay', { ...range, utcOffsetMinutes: 120 });
    expect(plus2.rows).toEqual([{ date: '2026-01-12', totalMs: 2 * HOUR, entryCount: 2 }]);
    expect(plus2.totalMs).toBe(2 * HOUR);
  });
});
