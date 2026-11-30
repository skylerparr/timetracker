import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AnyEventMessage } from '@shared/ws';
import { SocketClient } from '@client/api/socket';
import { createTestApp, type TestApp } from '../server/helpers';

/** Runs the browser SocketClient against the real hub (Node has a global WebSocket). */
describe('SocketClient', () => {
  let t: TestApp;
  let client: SocketClient;

  const waitFor = async (check: () => boolean, ms = 5000) => {
    const end = Date.now() + ms;
    while (!check()) {
      if (Date.now() > end) throw new Error('condition not met in time');
      await new Promise((r) => setTimeout(r, 20));
    }
  };

  beforeEach(async () => {
    t = await createTestApp();
    const address = await t.app.listen({ port: 0, host: '127.0.0.1' });
    client = new SocketClient(`${address.replace('http', 'ws')}/ws`);
  });
  afterEach(async () => {
    client.disconnect();
    await t.close();
  });

  it('delivers events for subscribed channels after the subscription is confirmed', async () => {
    const events: AnyEventMessage[] = [];
    let ready = 0;
    client.subscribe('clients', (e) => events.push(e), () => ready++);
    client.connect();
    await waitFor(() => ready === 1);

    const created = await t.call('clients.create', { name: 'Live' });
    await waitFor(() => events.length === 1);
    expect(events[0]).toMatchObject({ channel: 'clients', op: 'created', data: created });
  });

  it('reconnects, resubscribes and signals ready again so caches refetch', async () => {
    const statuses: string[] = [];
    client.onStatus((s) => statuses.push(s));
    let ready = 0;
    const events: AnyEventMessage[] = [];
    client.subscribe('clients', (e) => events.push(e), () => ready++);
    client.connect();
    await waitFor(() => ready === 1);

    // Drop the connection from the server side.
    t.app.websocketServer.clients.forEach((ws) => ws.terminate());
    await waitFor(() => ready === 2, 8000);
    expect(statuses).toContain('closed');
    expect(client.status).toBe('open');

    await t.call('clients.create', { name: 'After reconnect' });
    await waitFor(() => events.length === 1);
  });

  it('unsubscribes when the last handler leaves', async () => {
    let ready = 0;
    const events: AnyEventMessage[] = [];
    const off = client.subscribe('clients', (e) => events.push(e), () => ready++);
    client.connect();
    await waitFor(() => ready === 1);
    off();
    await new Promise((r) => setTimeout(r, 100));
    await t.call('clients.create', { name: 'Unheard' });
    await new Promise((r) => setTimeout(r, 150));
    expect(events).toEqual([]);
  });
});
