import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, HOUR, summarize, type TestApp } from './helpers';

describe('projects and tasks', () => {
  let t: TestApp;
  beforeEach(async () => {
    t = await createTestApp();
  });
  afterEach(() => t.close());

  it('requires existing parents', async () => {
    expect((await t.fail('projects.create', { clientId: 5, name: 'P' })).code).toBe('NOT_FOUND');
    expect((await t.fail('tasks.create', { projectId: 5, name: 'T' })).code).toBe('NOT_FOUND');
    const { project } = await t.seed();
    expect((await t.fail('projects.update', { id: project.id, clientId: 99 })).code).toBe('NOT_FOUND');
  });

  it('applies the default colour and validates colours', async () => {
    const c = await t.call('clients.create', { name: 'C' });
    expect((await t.call('projects.create', { clientId: c.id, name: 'P' })).color).toBe('#3b82f6');
    expect((await t.fail('projects.create', { clientId: c.id, name: 'P', color: 'red' })).code).toBe(
      'VALIDATION_ERROR',
    );
  });

  it('filters lists by parent', async () => {
    const a = await t.seed('A');
    const b = await t.seed('B');
    expect((await t.call('projects.list', { clientId: a.client.id })).map((p) => p.id)).toEqual([a.project.id]);
    expect((await t.call('tasks.list', { projectId: b.project.id })).map((x) => x.id)).toEqual([b.task.id]);
    expect(await t.call('tasks.list', {})).toHaveLength(2);
  });

  it('moves a task to another project', async () => {
    const a = await t.seed('A');
    const b = await t.seed('B');
    const moved = await t.call('tasks.update', { id: a.task.id, projectId: b.project.id });
    expect(moved.projectId).toBe(b.project.id);
  });

  it('blocks deleting records that have children and reports counts', async () => {
    const { client, project, task } = await t.seed();
    t.advance(HOUR);
    await t.call('timer.start', { taskId: task.id });
    t.clearEvents();

    const err = await t.fail('clients.delete', { id: client.id });
    expect(err).toMatchObject({
      status: 409,
      code: 'CONFLICT',
      details: { reason: 'HAS_CHILDREN', childCounts: { projects: 1, tasks: 1, timeEntries: 1 } },
    });
    expect((await t.fail('projects.delete', { id: project.id })).code).toBe('CONFLICT');
    expect((await t.fail('tasks.delete', { id: task.id })).code).toBe('CONFLICT');
    expect(t.events).toEqual([]);
  });

  it('cascades bottom-up, emitting deleted events and a timer update', async () => {
    const { client, project, task } = await t.seed();
    const other = await t.call('tasks.create', { projectId: project.id, name: 'Other' });
    const started = await t.call('timer.start', { taskId: task.id });
    t.clearEvents();

    const result = await t.call('clients.delete', { id: client.id, cascade: true });
    expect(result).toEqual({
      clients: [client.id],
      projects: [project.id],
      tasks: [task.id, other.id].sort((x, y) => x - y),
      timeEntries: [started.started.id],
    });
    expect(summarize(t.events)).toEqual([
      'timeEntries:deleted',
      'tasks:deleted',
      'tasks:deleted',
      'projects:deleted',
      'clients:deleted',
      'timer:updated',
    ]);
    expect(t.events.at(-1)!.data).toMatchObject({ running: null });
    expect(await t.call('timer.current', {})).toMatchObject({ running: null });
  });

  it('cascades a project delete without touching siblings', async () => {
    const a = await t.seed('A');
    const sibling = await t.call('projects.create', { clientId: a.client.id, name: 'Sibling' });
    await t.call('projects.delete', { id: a.project.id, cascade: true });
    expect((await t.call('projects.list', {})).map((p) => p.id)).toEqual([sibling.id]);
    expect(await t.call('tasks.list', {})).toEqual([]);
    expect(await t.call('clients.list', {})).toHaveLength(1);
  });
});
