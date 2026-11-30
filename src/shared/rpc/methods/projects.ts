import { z } from 'zod';
import {
  DeleteInputSchema,
  DeleteResultSchema,
  IdInputSchema,
  ProjectCreateSchema,
  ProjectListInputSchema,
  ProjectSchema,
  ProjectUpdateSchema,
} from '../../schemas';
import { defineMethod } from '../contract';
import { exProject } from '../examples';

export const projectMethods = {
  'projects.list': defineMethod({
    summary: 'List projects',
    description: 'Projects ordered by name, optionally filtered by client.',
    input: ProjectListInputSchema,
    output: z.array(ProjectSchema),
    errors: [],
    emits: [],
    example: { input: { clientId: 1 }, output: [exProject] },
  }),

  'projects.get': defineMethod({
    summary: 'Get a project',
    input: IdInputSchema,
    output: ProjectSchema,
    errors: ['NOT_FOUND'],
    emits: [],
    example: { input: { id: 3 }, output: exProject },
  }),

  'projects.create': defineMethod({
    summary: 'Create a project',
    description: 'The client must exist (NOT_FOUND otherwise).',
    input: ProjectCreateSchema,
    output: ProjectSchema,
    errors: ['NOT_FOUND'],
    emits: ['projects'],
    example: {
      input: { clientId: 1, name: 'Website redesign', color: '#3b82f6' },
      output: exProject,
    },
  }),

  'projects.update': defineMethod({
    summary: 'Update a project',
    description: 'Only the fields present are changed. Changing `clientId` moves the project.',
    input: ProjectUpdateSchema,
    output: ProjectSchema,
    errors: ['NOT_FOUND'],
    emits: ['projects'],
    example: {
      input: { id: 3, color: '#10b981' },
      output: { ...exProject, color: '#10b981', updatedAt: '2026-01-13T08:00:00.000Z' },
    },
  }),

  'projects.delete': defineMethod({
    summary: 'Delete a project',
    description:
      'Fails with CONFLICT when the project still has tasks, unless `cascade` is true. ' +
      'A cascade removes its tasks and their time entries.',
    input: DeleteInputSchema,
    output: DeleteResultSchema,
    errors: ['NOT_FOUND', 'CONFLICT'],
    emits: ['projects', 'tasks', 'timeEntries', 'timer'],
    example: {
      input: { id: 3, cascade: true },
      output: { clients: [], projects: [3], tasks: [7], timeEntries: [42] },
    },
  }),
};
