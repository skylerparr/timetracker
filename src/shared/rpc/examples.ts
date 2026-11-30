import type { Client, Project, Task, TimeEntry } from '../schemas';

/** Realistic sample records used in method examples and the generated docs. */
const created = '2026-01-12T08:00:00.000Z';

export const exClient: Client = {
  id: 1,
  name: 'Acme Corp',
  notes: 'Billed monthly',
  createdAt: created,
  updatedAt: created,
};

export const exProject: Project = {
  id: 3,
  clientId: 1,
  name: 'Website redesign',
  color: '#3b82f6',
  createdAt: created,
  updatedAt: created,
};

export const exTask: Task = {
  id: 7,
  projectId: 3,
  name: 'Landing page',
  createdAt: created,
  updatedAt: created,
};

export const exEntry: TimeEntry = {
  id: 42,
  taskId: 7,
  startedAt: '2026-01-12T09:00:00.000Z',
  endedAt: '2026-01-12T10:30:00.000Z',
  notes: 'Hero section layout',
  tags: ['design'],
  createdAt: '2026-01-12T09:00:00.000Z',
  updatedAt: '2026-01-12T10:30:00.000Z',
};

export const exRunning: TimeEntry = {
  ...exEntry,
  id: 43,
  startedAt: '2026-01-12T10:30:00.000Z',
  endedAt: null,
  notes: 'Copy review',
  tags: [],
  createdAt: '2026-01-12T10:30:00.000Z',
  updatedAt: '2026-01-12T10:30:00.000Z',
};

export const exNow = '2026-01-12T10:45:00.000Z';
