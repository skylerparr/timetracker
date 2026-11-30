import { z } from 'zod';
import {
  DeleteResultSchema,
  IdInputSchema,
  TimeEntryCreateSchema,
  TimeEntryListInputSchema,
  TimeEntrySchema,
  TimeEntryUpdateSchema,
} from '../../schemas';
import { defineMethod } from '../contract';
import { exEntry } from '../examples';

export const timeEntryMethods = {
  'timeEntries.list': defineMethod({
    summary: 'List time entries',
    description:
      'Entries overlapping `[from, to)`, newest first. The running entry is included when it ' +
      'overlaps the range. Filters combine with AND.',
    input: TimeEntryListInputSchema,
    output: z.array(TimeEntrySchema),
    errors: [],
    emits: [],
    example: {
      input: { from: '2026-01-12T00:00:00.000Z', to: '2026-01-13T00:00:00.000Z' },
      output: [exEntry],
    },
  }),

  'timeEntries.get': defineMethod({
    summary: 'Get a time entry',
    input: IdInputSchema,
    output: TimeEntrySchema,
    errors: ['NOT_FOUND'],
    emits: [],
    example: { input: { id: 42 }, output: exEntry },
  }),

  'timeEntries.create': defineMethod({
    summary: 'Add a manual (completed) entry',
    description:
      '`endedAt` must be after `startedAt` and not in the future (server clock). The entry may ' +
      'not overlap the running timer (CONFLICT). Use `timer.start` to create running entries.',
    input: TimeEntryCreateSchema,
    output: TimeEntrySchema,
    errors: ['NOT_FOUND', 'CONFLICT'],
    emits: ['timeEntries'],
    example: {
      input: {
        taskId: 7,
        startedAt: '2026-01-12T09:00:00.000Z',
        endedAt: '2026-01-12T10:30:00.000Z',
        notes: 'Hero section layout',
        tags: ['design'],
      },
      output: exEntry,
    },
  }),

  'timeEntries.update': defineMethod({
    summary: 'Edit a time entry',
    description:
      'Only the fields present are changed. The same time rules as `create` apply. On the running ' +
      'entry `startedAt` may be changed (not into the future) but `endedAt` may not: use `timer.stop`.',
    input: TimeEntryUpdateSchema,
    output: TimeEntrySchema,
    errors: ['NOT_FOUND', 'CONFLICT'],
    emits: ['timeEntries', 'timer'],
    example: {
      input: { id: 42, notes: 'Hero + footer', tags: ['design', 'frontend'] },
      output: { ...exEntry, notes: 'Hero + footer', tags: ['design', 'frontend'] },
    },
  }),

  'timeEntries.delete': defineMethod({
    summary: 'Delete a time entry',
    description: 'Deleting the running entry also clears the timer (a `timer` event is emitted).',
    input: IdInputSchema,
    output: DeleteResultSchema,
    errors: ['NOT_FOUND'],
    emits: ['timeEntries', 'timer'],
    example: {
      input: { id: 42 },
      output: { clients: [], projects: [], tasks: [], timeEntries: [42] },
    },
  }),
};
