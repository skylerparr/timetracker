import type { Client, Project, Task, TimeEntry } from '@shared/schemas';

export const iso = (ms: number): string => new Date(ms).toISOString();
export const ms = (isoString: string): number => Date.parse(isoString);

interface Audit {
  created_at: number;
  updated_at: number;
}

export interface ClientRow extends Audit {
  id: number;
  name: string;
  notes: string;
}

export interface ProjectRow extends Audit {
  id: number;
  client_id: number;
  name: string;
  color: string;
}

export interface TaskRow extends Audit {
  id: number;
  project_id: number;
  name: string;
}

export interface EntryRow extends Audit {
  id: number;
  task_id: number;
  started_at: number;
  ended_at: number | null;
  notes: string;
  tags: string;
}

const audit = (r: Audit) => ({ createdAt: iso(r.created_at), updatedAt: iso(r.updated_at) });

export const toClient = (r: ClientRow): Client => ({ id: r.id, name: r.name, notes: r.notes, ...audit(r) });

export const toProject = (r: ProjectRow): Project => ({
  id: r.id,
  clientId: r.client_id,
  name: r.name,
  color: r.color,
  ...audit(r),
});

export const toTask = (r: TaskRow): Task => ({ id: r.id, projectId: r.project_id, name: r.name, ...audit(r) });

export const toEntry = (r: EntryRow): TimeEntry => ({
  id: r.id,
  taskId: r.task_id,
  startedAt: iso(r.started_at),
  endedAt: r.ended_at === null ? null : iso(r.ended_at),
  notes: r.notes,
  tags: JSON.parse(r.tags) as string[],
  ...audit(r),
});
