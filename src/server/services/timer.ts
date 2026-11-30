import type { MethodParsedInput } from '@shared/rpc';
import type { TimeEntry, TimerStartResult, TimerState, TimerStopResult } from '@shared/schemas';
import type { Emit, ServiceContext } from './context';
import { toEntry, type EntryRow } from './mappers';
import { emitTimer, insertRow, requireRow, runningRow, timerState, updateRow } from './sql';

/**
 * The single, server-side timer. A running timer is a time entry with
 * `ended_at IS NULL`; a unique partial index guarantees there is at most one.
 * Every start/stop instant comes from the server clock.
 */
export function timerService(ctx: ServiceContext) {
  function stopRunning(emit: Emit, now: number): TimeEntry | null {
    const running = runningRow(ctx);
    if (!running) return null;
    const stopped = toEntry(updateRow<EntryRow>(ctx, 'time_entries', running.id, { ended_at: now }));
    emit({ channel: 'timeEntries', op: 'updated', data: stopped });
    return stopped;
  }

  return {
    current(): TimerState {
      return timerState(ctx);
    },

    start(input: MethodParsedInput<'timer.start'>): TimerStartResult {
      return ctx.tx((emit) => {
        requireRow(ctx, 'tasks', input.taskId);
        const now = ctx.clock();
        const stopped = stopRunning(emit, now);
        const row = insertRow<EntryRow>(ctx, 'time_entries', {
          task_id: input.taskId,
          started_at: now,
          ended_at: null,
          notes: input.notes,
          tags: JSON.stringify(input.tags),
        });
        const started = toEntry(row);
        emit({ channel: 'timeEntries', op: 'created', data: started });
        emitTimer(ctx, emit);
        return { started, stopped };
      });
    },

    stop(): TimerStopResult {
      return ctx.tx((emit) => {
        const stopped = stopRunning(emit, ctx.clock());
        if (stopped) emitTimer(ctx, emit);
        return { stopped };
      });
    },
  };
}
