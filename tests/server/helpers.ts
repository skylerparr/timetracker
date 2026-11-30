import { RpcError, type ErrorCode } from '@shared/errors';
import type { MethodInput, MethodName, MethodOutput } from '@shared/rpc';
import type { DomainEvent } from '@shared/ws';
import { buildApp } from '@server/app';

export const T0 = '2026-01-12T12:00:00.000Z';
export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const at = (offsetMs: number) => new Date(Date.parse(T0) + offsetMs).toISOString();

/** An app on an in-memory database with a controllable server clock. */
export async function createTestApp() {
  let now = Date.parse(T0);
  const built = await buildApp({ dbPath: ':memory:', clock: () => now });
  const events: DomainEvent[] = [];
  built.broadcaster.listen((e) => events.push(e));

  async function raw(name: string, payload: unknown = {}) {
    const res = await built.app.inject({ method: 'POST', url: `/rpc/${name}`, payload: payload as object });
    return { status: res.statusCode, body: res.json() as Record<string, any> };
  }

  async function call<N extends MethodName>(name: N, input: MethodInput<N>): Promise<MethodOutput<N>> {
    const res = await raw(name, input);
    if (res.status !== 200) {
      const { code, message, details } = res.body.error;
      throw new RpcError(code, message, details);
    }
    return res.body.result as MethodOutput<N>;
  }

  /** Calls a method that must fail and returns the error body plus HTTP status. */
  async function fail<N extends MethodName>(name: N, input: MethodInput<N> | Record<string, unknown>) {
    const res = await raw(name, input);
    if (res.status === 200) throw new Error(`${name} unexpectedly succeeded`);
    return { status: res.status, ...(res.body.error as { code: ErrorCode; message: string; details?: any }) };
  }

  /** Creates client → project → task and returns them. */
  async function seed(name = 'Acme') {
    const client = await call('clients.create', { name });
    const project = await call('projects.create', { clientId: client.id, name: `${name} site` });
    const task = await call('tasks.create', { projectId: project.id, name: `${name} build` });
    return { client, project, task };
  }

  return {
    ...built,
    raw,
    call,
    fail,
    seed,
    events,
    clearEvents: () => events.splice(0, events.length),
    advance: (ms: number) => {
      now += ms;
    },
    now: () => new Date(now).toISOString(),
    close: () => built.app.close(),
  };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;

export const summarize = (events: DomainEvent[]) => events.map((e) => `${e.channel}:${e.op}`);
