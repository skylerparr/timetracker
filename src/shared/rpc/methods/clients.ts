import { z } from 'zod';
import {
  ClientCreateSchema,
  ClientSchema,
  ClientUpdateSchema,
  DeleteInputSchema,
  DeleteResultSchema,
  EmptyInputSchema,
  IdInputSchema,
} from '../../schemas';
import { defineMethod } from '../contract';
import { exClient } from '../examples';

export const clientMethods = {
  'clients.list': defineMethod({
    summary: 'List clients',
    description: 'All clients ordered by name (case-insensitive).',
    input: EmptyInputSchema,
    output: z.array(ClientSchema),
    errors: [],
    emits: [],
    example: { input: {}, output: [exClient] },
  }),

  'clients.get': defineMethod({
    summary: 'Get a client',
    input: IdInputSchema,
    output: ClientSchema,
    errors: ['NOT_FOUND'],
    emits: [],
    example: { input: { id: 1 }, output: exClient },
  }),

  'clients.create': defineMethod({
    summary: 'Create a client',
    input: ClientCreateSchema,
    output: ClientSchema,
    errors: [],
    emits: ['clients'],
    example: { input: { name: 'Acme Corp', notes: 'Billed monthly' }, output: exClient },
  }),

  'clients.update': defineMethod({
    summary: 'Update a client',
    description: 'Only the fields present in the request are changed.',
    input: ClientUpdateSchema,
    output: ClientSchema,
    errors: ['NOT_FOUND'],
    emits: ['clients'],
    example: {
      input: { id: 1, name: 'Acme Inc.' },
      output: { ...exClient, name: 'Acme Inc.', updatedAt: '2026-01-13T08:00:00.000Z' },
    },
  }),

  'clients.delete': defineMethod({
    summary: 'Delete a client',
    description:
      'Fails with CONFLICT (details list child counts) when the client still has projects, ' +
      'unless `cascade` is true. A cascade removes projects, tasks and time entries and emits ' +
      'a `deleted` event for each record (and a `timer` update if the running entry was removed).',
    input: DeleteInputSchema,
    output: DeleteResultSchema,
    errors: ['NOT_FOUND', 'CONFLICT'],
    emits: ['clients', 'projects', 'tasks', 'timeEntries', 'timer'],
    example: {
      input: { id: 1, cascade: true },
      output: { clients: [1], projects: [3], tasks: [7], timeEntries: [42, 43] },
    },
  }),
};
