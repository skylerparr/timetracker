import { RpcError } from '@shared/errors';
import type { TimerState } from '@shared/schemas';
import type { Emit, ServiceContext } from './context';
import { iso, toEntry, type EntryRow } from './mappers';

/** Internal table names. Never derived from user input. */
export type Table = 'clients' | 'projects' | 'tasks' | 'time_entries';

const entityNames: Record<Table, string> = {
  clients: 'Client',
  projects: 'Project',
  tasks: 'Task',
  time_entries: 'TimeEntry',
};

export function findRow<T>(ctx: ServiceContext, table: Table, id: number): T | undefined {
  return ctx.db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id) as T | undefined;
}

export function requireRow<T>(ctx: ServiceContext, table: Table, id: number): T {
  const row = findRow<T>(ctx, table, id);
  if (!row) {
    const entity = entityNames[table];
    throw new RpcError('NOT_FOUND', `${entity} ${id} not found`, { entity, id });
  }
  return row;
}

/** Inserts a row with created_at/updated_at stamped from the server clock. */
export function insertRow<T>(ctx: ServiceContext, table: Table, values: Record<string, unknown>): T {
  const now = ctx.clock();
  const cols = { ...values, created_at: now, updated_at: now };
  const names = Object.keys(cols);
  const sql = `INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map((n) => `@${n}`).join(', ')})`;
  const { lastInsertRowid } = ctx.db.prepare(sql).run(cols);
  return requireRow<T>(ctx, table, Number(lastInsertRowid));
}

/** Updates the given columns (undefined values are skipped) and bumps updated_at. */
export function updateRow<T>(
  ctx: ServiceContext,
  table: Table,
  id: number,
  values: Record<string, unknown>,
): T {
  const cols: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) if (value !== undefined) cols[key] = value;
  cols.updated_at = ctx.clock();
  const sets = Object.keys(cols).map((c) => `${c} = @${c}`);
  ctx.db.prepare(`UPDATE ${table} SET ${sets.join(', ')} WHERE id = @id`).run({ ...cols, id });
  return requireRow<T>(ctx, table, id);
}

export function runningRow(ctx: ServiceContext): EntryRow | undefined {
  return ctx.db.prepare('SELECT * FROM time_entries WHERE ended_at IS NULL').get() as EntryRow | undefined;
}

export function timerState(ctx: ServiceContext): TimerState {
  const row = runningRow(ctx);
  return { running: row ? toEntry(row) : null, serverNow: iso(ctx.clock()) };
}

export function emitTimer(ctx: ServiceContext, emit: Emit): void {
  emit({ channel: 'timer', op: 'updated', data: timerState(ctx) });
}
