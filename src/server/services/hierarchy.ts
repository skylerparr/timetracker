import { RpcError } from '@shared/errors';
import { emptyDeleteResult, type DeleteResult } from '@shared/schemas';
import type { DomainEvent, ListChannel } from '@shared/ws';
import type { Emit, ServiceContext } from './context';
import { toClient, toEntry, toProject, toTask, type EntryRow } from './mappers';
import { emitTimer, requireRow, type Table } from './sql';

interface Level {
  table: Table;
  channel: ListChannel;
  /** Foreign key pointing at the level above. */
  parentColumn: string | null;
  toEvent: (row: never) => DomainEvent;
}

const deleted = <C extends ListChannel>(channel: C) => (data: unknown) =>
  ({ channel, op: 'deleted', data }) as DomainEvent;

/** client → project → task → time entry, top to bottom. */
const levels: Level[] = [
  { table: 'clients', channel: 'clients', parentColumn: null, toEvent: (r) => deleted('clients')(toClient(r)) },
  { table: 'projects', channel: 'projects', parentColumn: 'client_id', toEvent: (r) => deleted('projects')(toProject(r)) },
  { table: 'tasks', channel: 'tasks', parentColumn: 'project_id', toEvent: (r) => deleted('tasks')(toTask(r)) },
  { table: 'time_entries', channel: 'timeEntries', parentColumn: 'task_id', toEvent: (r) => deleted('timeEntries')(toEntry(r)) },
];

interface Collected {
  level: Level;
  rows: { id: number }[];
}

/** Collects the record and all of its descendants, level by level. */
function collect(ctx: ServiceContext, start: number, id: number): Collected[] {
  const first = levels[start]!;
  const out: Collected[] = [{ level: first, rows: [requireRow<{ id: number }>(ctx, first.table, id)] }];
  let parentIds = [id];
  for (let i = start + 1; i < levels.length && parentIds.length > 0; i++) {
    const level = levels[i]!;
    const rows = ctx.db
      .prepare(`SELECT * FROM ${level.table} WHERE ${level.parentColumn} IN (SELECT value FROM json_each(?))`)
      .all(JSON.stringify(parentIds)) as { id: number }[];
    out.push({ level, rows });
    parentIds = rows.map((r) => r.id);
  }
  return out;
}

/**
 * Deletes a record of the given table. Without `cascade` the delete fails with
 * CONFLICT when descendants exist; with it, descendants are removed bottom-up
 * and a `deleted` event is emitted for every record.
 */
export function deleteWithDescendants(
  ctx: ServiceContext,
  table: Table,
  id: number,
  cascade: boolean,
): DeleteResult {
  const start = levels.findIndex((l) => l.table === table);
  return ctx.tx((emit: Emit) => {
    const collected = collect(ctx, start, id);
    const descendants = collected.slice(1).filter((c) => c.rows.length > 0);
    if (!cascade && descendants.length > 0) {
      const counts = Object.fromEntries(descendants.map((c) => [c.level.channel, c.rows.length]));
      const summary = descendants.map((c) => `${c.rows.length} ${c.level.channel}`).join(', ');
      throw new RpcError('CONFLICT', `Record still has children (${summary}). Pass cascade: true to delete them too.`, {
        reason: 'HAS_CHILDREN',
        childCounts: counts,
      });
    }

    const result = emptyDeleteResult();
    let stoppedTimer = false;
    for (const { level, rows } of [...collected].reverse()) {
      const del = ctx.db.prepare(`DELETE FROM ${level.table} WHERE id = ?`);
      for (const row of rows) {
        del.run(row.id);
        if (level.table === 'time_entries' && (row as EntryRow).ended_at === null) stoppedTimer = true;
        result[level.channel].push(row.id);
        emit(level.toEvent(row as never));
      }
    }
    if (stoppedTimer) emitTimer(ctx, emit);
    for (const key of Object.keys(result) as (keyof DeleteResult)[]) result[key].sort((a, b) => a - b);
    return result;
  });
}
