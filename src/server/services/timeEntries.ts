import { RpcError } from '@shared/errors';
import type { MethodParsedInput } from '@shared/rpc';
import type { TimeEntry } from '@shared/schemas';
import type { ServiceContext } from './context';
import { deleteWithDescendants } from './hierarchy';
import { ms, toEntry, type EntryRow } from './mappers';
import { emitTimer, insertRow, requireRow, runningRow, updateRow } from './sql';

const invalid = (field: string, message: string) =>
  new RpcError('VALIDATION_ERROR', message, { issues: [{ path: [field], message, code: 'custom' }] });

/** Rules shared by create and update for completed entries. */
function checkCompleted(ctx: ServiceContext, start: number, end: number, selfId?: number): void {
  if (end <= start) throw invalid('endedAt', 'End must be after start');
  if (end > ctx.clock()) throw invalid('endedAt', 'End cannot be in the future');
  const running = runningRow(ctx);
  if (running && running.id !== selfId && end > running.started_at) {
    throw new RpcError('CONFLICT', 'Entry overlaps the running timer', {
      reason: 'OVERLAPS_RUNNING_TIMER',
      runningEntryId: running.id,
    });
  }
}

export function timeEntryService(ctx: ServiceContext) {
  return {
    list(input: MethodParsedInput<'timeEntries.list'>): TimeEntry[] {
      const rows = ctx.db
        .prepare(
          `SELECT e.* FROM time_entries e
           JOIN tasks t ON t.id = e.task_id
           JOIN projects p ON p.id = t.project_id
           WHERE (@from IS NULL OR e.ended_at IS NULL OR e.ended_at > @from)
             AND (@to IS NULL OR e.started_at < @to)
             AND (@taskId IS NULL OR e.task_id = @taskId)
             AND (@projectId IS NULL OR t.project_id = @projectId)
             AND (@clientId IS NULL OR p.client_id = @clientId)
             AND (@tag IS NULL OR EXISTS (SELECT 1 FROM json_each(e.tags) WHERE value = @tag))
           ORDER BY e.started_at DESC, e.id DESC
           LIMIT @limit`,
        )
        .all({
          from: input.from ? ms(input.from) : null,
          to: input.to ? ms(input.to) : null,
          taskId: input.taskId ?? null,
          projectId: input.projectId ?? null,
          clientId: input.clientId ?? null,
          tag: input.tag ?? null,
          limit: input.limit,
        }) as EntryRow[];
      return rows.map(toEntry);
    },

    get(id: number): TimeEntry {
      return toEntry(requireRow<EntryRow>(ctx, 'time_entries', id));
    },

    create(input: MethodParsedInput<'timeEntries.create'>): TimeEntry {
      return ctx.tx((emit) => {
        requireRow(ctx, 'tasks', input.taskId);
        const start = ms(input.startedAt);
        const end = ms(input.endedAt);
        checkCompleted(ctx, start, end);
        const row = insertRow<EntryRow>(ctx, 'time_entries', {
          task_id: input.taskId,
          started_at: start,
          ended_at: end,
          notes: input.notes,
          tags: JSON.stringify(input.tags),
        });
        const entry = toEntry(row);
        emit({ channel: 'timeEntries', op: 'created', data: entry });
        return entry;
      });
    },

    update(input: MethodParsedInput<'timeEntries.update'>): TimeEntry {
      return ctx.tx((emit) => {
        const current = requireRow<EntryRow>(ctx, 'time_entries', input.id);
        if (input.taskId !== undefined) requireRow(ctx, 'tasks', input.taskId);
        const isRunning = current.ended_at === null;
        const start = input.startedAt ? ms(input.startedAt) : current.started_at;

        if (isRunning) {
          if (input.endedAt !== undefined) {
            throw new RpcError('BAD_REQUEST', 'Cannot set endedAt on the running entry; use timer.stop');
          }
          if (start > ctx.clock()) throw invalid('startedAt', 'Start cannot be in the future');
        } else {
          const end = input.endedAt ? ms(input.endedAt) : current.ended_at!;
          checkCompleted(ctx, start, end, current.id);
        }

        const row = updateRow<EntryRow>(ctx, 'time_entries', input.id, {
          task_id: input.taskId,
          started_at: input.startedAt ? start : undefined,
          ended_at: input.endedAt ? ms(input.endedAt) : undefined,
          notes: input.notes,
          tags: input.tags ? JSON.stringify(input.tags) : undefined,
        });
        const entry = toEntry(row);
        emit({ channel: 'timeEntries', op: 'updated', data: entry });
        if (isRunning) emitTimer(ctx, emit);
        return entry;
      });
    },

    delete(id: number) {
      return deleteWithDescendants(ctx, 'time_entries', id, false);
    },
  };
}
