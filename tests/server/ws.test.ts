import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import type { ServerMessage } from '@shared/ws';
import { createTestApp, type TestApp } from './helpers';

/** Minimal test client that queues incoming frames. */
class TestSocket {
  private queue: ServerMessage[] = [];
  private waiters: ((m: ServerMessage) => void)[] = [];
  constructor(readonly ws: WebSocket) {
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString()) as ServerMessage;
      const waiter = this.waiters.shift();
      if (waiter) waiter(msg);
      else this.queue.push(msg);
    });
  }
  static async open(url: string) {
    const ws = new WebSocket(url);
    const socket = new TestSocket(ws);
    await new Promise((resolve, reject) => ws.once('open', resolve).once('error', reject));
    return socket;
  }
  next(timeoutMs = 2000): Promise<ServerMessage> {
    const queued = this.queue.shift();
    if (queued) return Promise.resolve(queued);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timed out waiting for frame')), timeoutMs);
      this.waiters.push((m) => {
        clearTimeout(timer);
        resolve(m);
      });
    });
  }
  /** Resolves true if no frame arrives within `ms`. */
  async silentFor(ms: number) {
    await new Promise((r) => setTimeout(r, ms));
    return this.queue.length === 0;
  }
  send(msg: unknown) {
    this.ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }
  close() {
    this.ws.close();
  }
}

describe('WebSocket hub', () => {
  let t: TestApp;
  let url: string;
  const sockets: TestSocket[] = [];
  const connect = async () => {
    const s = await TestSocket.open(url);
    sockets.push(s);
    expect((await s.next()).type).toBe('hello');
    return s;
  };

  beforeEach(async () => {
    t = await createTestApp();
    const address = await t.app.listen({ port: 0, host: '127.0.0.1' });
    url = `${address.replace('http', 'ws')}/ws`;
  });
  afterEach(async () => {
    sockets.splice(0).forEach((s) => s.close());
    await t.close();
  });

  it('delivers events only to sockets subscribed to the channel', async () => {
    const clientsSub = await connect();
    const timerSub = await connect();
    clientsSub.send({ type: 'subscribe', channels: ['clients'] });
    timerSub.send({ type: 'subscribe', channels: ['timer'] });
    expect(await clientsSub.next()).toEqual({ type: 'subscribed', channels: ['clients'] });
    expect(await timerSub.next()).toEqual({ type: 'subscribed', channels: ['timer'] });

    const created = await t.call('clients.create', { name: 'Live' });
    expect(await clientsSub.next()).toEqual({ type: 'event', channel: 'clients', op: 'created', data: created });
    expect(await timerSub.silentFor(100)).toBe(true);
  });

  it('stops delivering after unsubscribe', async () => {
    const s = await connect();
    s.send({ type: 'subscribe', channels: ['clients', 'tasks'] });
    await s.next();
    s.send({ type: 'unsubscribe', channels: ['clients'] });
    expect(await s.next()).toEqual({ type: 'subscribed', channels: ['tasks'] });
    await t.call('clients.create', { name: 'Quiet' });
    expect(await s.silentFor(100)).toBe(true);
  });

  it('pushes timer state when the timer starts', async () => {
    const { task } = await t.seed();
    const s = await connect();
    s.send({ type: 'subscribe', channels: ['timer'] });
    await s.next();
    const { started } = await t.call('timer.start', { taskId: task.id });
    expect(await s.next()).toMatchObject({ channel: 'timer', op: 'updated', data: { running: started } });
  });

  it('answers ping and reports invalid frames', async () => {
    const s = await connect();
    s.send({ type: 'ping' });
    expect(await s.next()).toMatchObject({ type: 'pong', serverNow: expect.any(String) });
    s.send('not json');
    expect(await s.next()).toMatchObject({ type: 'error', error: { code: 'BAD_REQUEST' } });
    s.send({ type: 'subscribe', channels: ['nope'] });
    expect(await s.next()).toMatchObject({ type: 'error', error: { code: 'VALIDATION_ERROR' } });
  });
});
