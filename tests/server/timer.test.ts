import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { at, createTestApp, HOUR, MIN, summarize, T0, type TestApp } from './helpers';

describe('timer', () => {
  let t: TestApp;
  let taskId: number;
  beforeEach(async () => {
    t = await createTestApp();
    taskId = (await t.seed()).task.id;
    t.clearEvents();
  });
  afterEach(() => t.close());

  it('starts and stops using only the server clock', async () => {
    const { started, stopped } = await t.call('timer.start', { taskId, notes: 'n', tags: ['a', 'a', 'b'] });
    expect(stopped).toBeNull();
    expect(started).toMatchObject({ taskId, startedAt: T0, endedAt: null, notes: 'n', tags: ['a', 'b'] });
    expect(await t.call('timer.current', {})).toEqual({ running: started, serverNow: T0 });

    t.advance(25 * MIN);
    const res = await t.call('timer.stop', {});
    expect(res.stopped).toMatchObject({ id: started.id, endedAt: at(25 * MIN) });
    expect((await t.call('timer.current', {})).running).toBeNull();
    expect(summarize(t.events)).toEqual(['timeEntries:created', 'timer:updated', 'timeEntries:updated', 'timer:updated']);
  });

  it('ignores client-supplied timestamps on start', async () => {
    const res = await t.raw('timer.start', { taskId, startedAt: '2020-01-01T00:00:00.000Z' });
    expect(res.body.result.started.startedAt).toBe(T0);
  });

  it('switching tasks stops the running entry at the same instant', async () => {
    const other = await t.call('tasks.create', { projectId: (await t.call('projects.list', {}))[0]!.id, name: 'B' });
    const first = await t.call('timer.start', { taskId });
    t.advance(10 * MIN);
    t.clearEvents();

    const second = await t.call('timer.start', { taskId: other.id });
    expect(second.stopped).toMatchObject({ id: first.started.id, endedAt: at(10 * MIN) });
    expect(second.started).toMatchObject({ taskId: other.id, startedAt: at(10 * MIN), endedAt: null });
    expect(summarize(t.events)).toEqual(['timeEntries:updated', 'timeEntries:created', 'timer:updated']);
    expect(t.events.at(-1)!.data).toMatchObject({ running: { id: second.started.id } });
  });

  it('keeps exactly one running entry under concurrent starts', async () => {
    await Promise.all(Array.from({ length: 8 }, () => t.call('timer.start', { taskId })));
    const entries = await t.call('timeEntries.list', {});
    expect(entries).toHaveLength(8);
    expect(entries.filter((e) => e.endedAt === null)).toHaveLength(1);
  });

  it('stop is a no-op when idle', async () => {
    expect(await t.call('timer.stop', {})).toEqual({ stopped: null });
    expect(t.events).toEqual([]);
  });

  it('rejects starting on a missing task', async () => {
    expect((await t.fail('timer.start', { taskId: 999 })).code).toBe('NOT_FOUND');
  });
});

describe('time entries', () => {
  let t: TestApp;
  let taskId: number;
  beforeEach(async () => {
    t = await createTestApp();
    taskId = (await t.seed()).task.id;
    t.clearEvents();
  });
  afterEach(() => t.close());

  const manual = (startOffset: number, endOffset: number) => ({
    taskId,
    startedAt: at(startOffset),
    endedAt: at(endOffset),
  });

  it('creates manual entries and validates times', async () => {
    const e = await t.call('timeEntries.create', { ...manual(-2 * HOUR, -HOUR), tags: ['x'] });
    expect(e).toMatchObject({ startedAt: at(-2 * HOUR), endedAt: at(-HOUR), tags: ['x'], notes: '' });

    const backwards = await t.fail('timeEntries.create', manual(-HOUR, -2 * HOUR));
    expect(backwards).toMatchObject({ code: 'VALIDATION_ERROR', details: { issues: [{ path: ['endedAt'] }] } });
    expect((await t.fail('timeEntries.create', manual(-HOUR, HOUR))).code).toBe('VALIDATION_ERROR');
    expect((await t.fail('timeEntries.create', { ...manual(-HOUR, -1), taskId: 404 })).code).toBe('NOT_FOUND');
  });

  it('rejects manual entries overlapping the running timer', async () => {
    t.advance(-30 * MIN);
    await t.call('timer.start', { taskId });
    t.advance(30 * MIN);
    const err = await t.fail('timeEntries.create', manual(-HOUR, -10 * MIN));
    expect(err).toMatchObject({ code: 'CONFLICT', details: { reason: 'OVERLAPS_RUNNING_TIMER' } });
    expect((await t.call('timeEntries.create', manual(-2 * HOUR, -HOUR))).id).toBeGreaterThan(0);
  });

  it('updates completed entries with the same rules', async () => {
    const e = await t.call('timeEntries.create', manual(-2 * HOUR, -HOUR));
    const updated = await t.call('timeEntries.update', { id: e.id, endedAt: at(-30 * MIN), notes: 'more' });
    expect(updated).toMatchObject({ endedAt: at(-30 * MIN), notes: 'more' });
    expect((await t.fail('timeEntries.update', { id: e.id, startedAt: at(0) })).code).toBe('VALIDATION_ERROR');
  });

  it('allows moving the running start back but not setting its end', async () => {
    const { started } = await t.call('timer.start', { taskId });
    t.clearEvents();
    const moved = await t.call('timeEntries.update', { id: started.id, startedAt: at(-HOUR) });
    expect(moved).toMatchObject({ startedAt: at(-HOUR), endedAt: null });
    expect(summarize(t.events)).toEqual(['timeEntries:updated', 'timer:updated']);

    expect((await t.fail('timeEntries.update', { id: started.id, endedAt: at(0) })).code).toBe('BAD_REQUEST');
    expect((await t.fail('timeEntries.update', { id: started.id, startedAt: at(MIN) })).code).toBe(
      'VALIDATION_ERROR',
    );
  });

  it('deleting the running entry clears the timer', async () => {
    const { started } = await t.call('timer.start', { taskId });
    t.clearEvents();
    await t.call('timeEntries.delete', { id: started.id });
    expect(summarize(t.events)).toEqual(['timeEntries:deleted', 'timer:updated']);
    expect((await t.call('timer.current', {})).running).toBeNull();
  });

  it('lists entries overlapping a range with filters', async () => {
    const other = await t.seed('Other');
    const a = await t.call('timeEntries.create', { ...manual(-5 * HOUR, -4 * HOUR), tags: ['design'] });
    const b = await t.call('timeEntries.create', manual(-3 * HOUR, -2 * HOUR));
    const c = await t.call('timeEntries.create', { ...manual(-2 * HOUR, -HOUR), taskId: other.task.id });
    const running = (await t.call('timer.start', { taskId })).started;

    const ids = async (input: Parameters<typeof t.call<'timeEntries.list'>>[1]) =>
      (await t.call('timeEntries.list', input)).map((e) => e.id);

    expect(await ids({})).toEqual([running.id, c.id, b.id, a.id]);
    expect(await ids({ from: at(-2.5 * HOUR), to: at(-HOUR) })).toEqual([c.id, b.id]);
    expect(await ids({ from: at(-30 * MIN) })).toEqual([running.id]);
    expect(await ids({ clientId: other.client.id })).toEqual([c.id]);
    expect(await ids({ tag: 'design' })).toEqual([a.id]);
    expect(await ids({ limit: 2 })).toEqual([running.id, c.id]);
  });
});
