import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, MIN, summarize, T0, type TestApp } from './helpers';

describe('clients', () => {
  let t: TestApp;
  beforeEach(async () => {
    t = await createTestApp();
  });
  afterEach(() => t.close());

  it('creates, lists (sorted by name), gets and updates', async () => {
    const b = await t.call('clients.create', { name: 'beta' });
    const a = await t.call('clients.create', { name: 'Alpha', notes: 'VIP' });
    expect(a).toMatchObject({ name: 'Alpha', notes: 'VIP', createdAt: T0, updatedAt: T0 });
    expect(b.notes).toBe('');

    expect((await t.call('clients.list', {})).map((c) => c.name)).toEqual(['Alpha', 'beta']);
    expect(await t.call('clients.get', { id: a.id })).toEqual(a);

    t.advance(5 * MIN);
    const updated = await t.call('clients.update', { id: a.id, name: 'Alpha Ltd' });
    expect(updated).toMatchObject({ name: 'Alpha Ltd', notes: 'VIP', createdAt: T0 });
    expect(updated.updatedAt).toBe(t.now());
  });

  it('trims names and rejects blank ones', async () => {
    expect((await t.call('clients.create', { name: '  Spaced  ' })).name).toBe('Spaced');
    expect((await t.fail('clients.create', { name: '   ' })).code).toBe('VALIDATION_ERROR');
  });

  it('returns NOT_FOUND for unknown ids', async () => {
    expect((await t.fail('clients.update', { id: 77, name: 'x' })).code).toBe('NOT_FOUND');
    expect((await t.fail('clients.delete', { id: 77 })).code).toBe('NOT_FOUND');
  });

  it('emits created/updated/deleted events with full records', async () => {
    const c = await t.call('clients.create', { name: 'Acme' });
    await t.call('clients.update', { id: c.id, notes: 'n' });
    await t.call('clients.delete', { id: c.id });
    expect(summarize(t.events)).toEqual(['clients:created', 'clients:updated', 'clients:deleted']);
    expect(t.events[2]!.data).toMatchObject({ id: c.id, name: 'Acme', notes: 'n' });
  });

  it('emits nothing when a call fails', async () => {
    await t.fail('clients.update', { id: 1, name: 'x' });
    expect(t.events).toEqual([]);
  });

  it('deletes a client without children', async () => {
    const c = await t.call('clients.create', { name: 'Solo' });
    expect(await t.call('clients.delete', { id: c.id })).toEqual({
      clients: [c.id],
      projects: [],
      tasks: [],
      timeEntries: [],
    });
    expect(await t.call('clients.list', {})).toEqual([]);
  });
});
