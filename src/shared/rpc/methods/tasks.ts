import { z } from 'zod';
import {
  DeleteInputSchema,
  DeleteResultSchema,
  IdInputSchema,
  TaskCreateSchema,
  TaskListInputSchema,
  TaskSchema,
  TaskUpdateSchema,
} from '../../schemas';
import { defineMethod } from '../contract';
import { exTask } from '../examples';

export const taskMethods = {
  'tasks.list': defineMethod({
    summary: 'List tasks',
    description: 'Tasks ordered by name, optionally filtered by project.',
    input: TaskListInputSchema,
    output: z.array(TaskSchema),
    errors: [],
    emits: [],
    example: { input: { projectId: 3 }, output: [exTask] },
  }),

  'tasks.get': defineMethod({
    summary: 'Get a task',
    input: IdInputSchema,
    output: TaskSchema,
    errors: ['NOT_FOUND'],
    emits: [],
    example: { input: { id: 7 }, output: exTask },
  }),

  'tasks.create': defineMethod({
    summary: 'Create a task',
    description: 'The project must exist (NOT_FOUND otherwise).',
    input: TaskCreateSchema,
    output: TaskSchema,
    errors: ['NOT_FOUND'],
    emits: ['tasks'],
    example: { input: { projectId: 3, name: 'Landing page' }, output: exTask },
  }),

  'tasks.update': defineMethod({
    summary: 'Update a task',
    description: 'Only the fields present are changed. Changing `projectId` moves the task.',
    input: TaskUpdateSchema,
    output: TaskSchema,
    errors: ['NOT_FOUND'],
    emits: ['tasks'],
    example: {
      input: { id: 7, name: 'Landing page v2' },
      output: { ...exTask, name: 'Landing page v2', updatedAt: '2026-01-13T08:00:00.000Z' },
    },
  }),

  'tasks.delete': defineMethod({
    summary: 'Delete a task',
    description:
      'Fails with CONFLICT when the task has time entries, unless `cascade` is true. ' +
      'A cascade removes the entries (stopping the timer if one of them is running).',
    input: DeleteInputSchema,
    output: DeleteResultSchema,
    errors: ['NOT_FOUND', 'CONFLICT'],
    emits: ['tasks', 'timeEntries', 'timer'],
    example: {
      input: { id: 7, cascade: true },
      output: { clients: [], projects: [], tasks: [7], timeEntries: [42] },
    },
  }),
};
