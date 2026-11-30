import Fastify from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RpcError } from '@shared/errors';
import { handlers } from '@server/rpc/handlers';
import type { Handlers } from '@server/rpc/registry';
import { rpcRouter } from '@server/rpc/router';
import { createTestApp, T0, type TestApp } from './helpers';

describe('RPC router', () => {
  let t: TestApp;
  beforeEach(async () => {
    t = await createTestApp();
  });
  afterEach(() => t.close());

  it('answers system.ping with pong and the server clock', async () => {
    const res = await t.raw('system.ping');
    expect(res.status).toBe(200);
    expect(res.body.result).toEqual({ message: 'pong', serverNow: T0, version: expect.any(String) });
  });

  it('treats a missing body as {}', async () => {
    const res = await t.app.inject({ method: 'POST', url: '/rpc/system.ping' });
    expect(res.statusCode).toBe(200);
  });

  it('rejects invalid input with VALIDATION_ERROR and issue paths', async () => {
    const err = await t.fail('clients.create', { name: '' });
    expect(err.status).toBe(422);
    expect(err.code).toBe('VALIDATION_ERROR');
    expect(err.details.issues[0].path).toEqual(['name']);
  });

  it('rejects unknown methods with METHOD_NOT_FOUND', async () => {
    const res = await t.raw('nope.nothing');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('METHOD_NOT_FOUND');
  });

  it('rejects non-POST requests with METHOD_NOT_FOUND', async () => {
    const res = await t.app.inject({ method: 'GET', url: '/rpc/system.ping' });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('METHOD_NOT_FOUND');
  });

  it('maps malformed JSON to BAD_REQUEST', async () => {
    const res = await t.app.inject({
      method: 'POST',
      url: '/rpc/system.ping',
      headers: { 'content-type': 'application/json' },
      payload: '{nope',
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('BAD_REQUEST');
  });

  it('maps domain errors (NOT_FOUND) to their HTTP status', async () => {
    const err = await t.fail('clients.get', { id: 999 });
    expect(err).toMatchObject({ status: 404, code: 'NOT_FOUND', details: { entity: 'Client', id: 999 } });
  });
});

describe('RPC router error mapping', () => {
  async function appWith(override: Partial<Handlers>) {
    const app = Fastify();
    await app.register(rpcRouter, {
      prefix: '/rpc',
      handlers: { ...handlers, ...override } as Handlers,
      context: { services: {} as never, version: 'test', clock: () => 0 },
    });
    return app;
  }

  it('hides unexpected exceptions behind INTERNAL', async () => {
    const app = await appWith({
      'system.ping': () => {
        throw new Error('secret stack detail');
      },
    });
    const res = await app.inject({ method: 'POST', url: '/rpc/system.ping', payload: {} });
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: { code: 'INTERNAL', message: 'Internal server error' } });
    await app.close();
  });

  it('validates handler output against the contract', async () => {
    const app = await appWith({ 'system.ping': () => ({ message: 'nope' }) as never });
    const res = await app.inject({ method: 'POST', url: '/rpc/system.ping', payload: {} });
    expect(res.statusCode).toBe(500);
    expect(res.json().error.code).toBe('INTERNAL');
    await app.close();
  });

  it('passes RpcError codes and details through', async () => {
    const app = await appWith({
      'system.ping': () => {
        throw new RpcError('CONFLICT', 'busy', { reason: 'X' });
      },
    });
    const res = await app.inject({ method: 'POST', url: '/rpc/system.ping', payload: {} });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: { code: 'CONFLICT', message: 'busy', details: { reason: 'X' } } });
    await app.close();
  });
});
