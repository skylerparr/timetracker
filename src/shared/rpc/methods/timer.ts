import {
  EmptyInputSchema,
  TimerStartResultSchema,
  TimerStartSchema,
  TimerStateSchema,
  TimerStopResultSchema,
} from '../../schemas';
import { defineMethod } from '../contract';
import { exEntry, exNow, exRunning } from '../examples';

export const timerMethods = {
  'timer.current': defineMethod({
    summary: 'Current timer state',
    description:
      'The running entry (or null) and the server clock. Clients compute elapsed time as ' +
      '`serverNow - startedAt` and tick locally using the offset between `serverNow` and their clock.',
    input: EmptyInputSchema,
    output: TimerStateSchema,
    errors: [],
    emits: [],
    example: { input: {}, output: { running: exRunning, serverNow: exNow } },
  }),

  'timer.start': defineMethod({
    summary: 'Start the timer',
    description:
      'Starts a new running entry on the task, stamped with the server clock. Only one timer ' +
      'can run: an already running entry is stopped at the same instant, in the same transaction.',
    input: TimerStartSchema,
    output: TimerStartResultSchema,
    errors: ['NOT_FOUND'],
    emits: ['timeEntries', 'timer'],
    example: {
      input: { taskId: 7, notes: 'Copy review' },
      output: { started: exRunning, stopped: { ...exEntry, endedAt: exRunning.startedAt } },
    },
  }),

  'timer.stop': defineMethod({
    summary: 'Stop the timer',
    description: 'Stops the running entry at the server clock. Returns `stopped: null` if nothing was running.',
    input: EmptyInputSchema,
    output: TimerStopResultSchema,
    errors: [],
    emits: ['timeEntries', 'timer'],
    example: {
      input: {},
      output: { stopped: { ...exRunning, endedAt: exNow, updatedAt: exNow } },
    },
  }),
};
