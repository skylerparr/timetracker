import type { Database } from 'better-sqlite3';
import type { DomainEvent } from '@shared/ws';
import type { Broadcaster } from '../ws/broadcaster';

export type Emit = (event: DomainEvent) => void;

export interface ServiceContext {
  db: Database;
  /** Server clock in epoch ms. The only source of "now" (injectable for tests). */
  clock: () => number;
  /**
   * Runs `fn` in a SQLite transaction. Events passed to `emit` are published
   * only after the outermost transaction commits; on rollback they are dropped.
   * Nested calls join the outer transaction.
   */
  tx: <T>(fn: (emit: Emit) => T) => T;
}

export function createContext(
  db: Database,
  broadcaster: Broadcaster,
  clock: () => number = Date.now,
): ServiceContext {
  let depth = 0;
  let pending: DomainEvent[] = [];
  const emit: Emit = (event) => pending.push(event);
  const runInTransaction = db.transaction(<T>(fn: (e: Emit) => T): T => fn(emit));

  function tx<T>(fn: (emit: Emit) => T): T {
    if (depth > 0) return fn(emit);
    depth++;
    pending = [];
    let events: DomainEvent[] = [];
    try {
      const result = runInTransaction(fn) as T;
      events = pending;
      return result;
    } finally {
      pending = [];
      depth--;
      for (const event of events) broadcaster.publish(event);
    }
  }

  return { db, clock, tx };
}
