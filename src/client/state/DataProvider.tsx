import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { Client, Project, Task } from '@shared/schemas';
import { call } from '../api/rpc';
import { useChannel } from '../hooks/useChannel';
import { useTimer, type TimerApi } from '../hooks/useTimer';
import { byName } from '../lib/cache';

export interface TaskPath {
  task: Task;
  project?: Project;
  client?: Client;
  /** "Client / Project" */
  group: string;
  /** "Client / Project / Task" */
  label: string;
}

export interface Data {
  clients: Client[];
  projects: Project[];
  tasks: Task[];
  loading: boolean;
  error: unknown;
  clientById: Map<number, Client>;
  projectById: Map<number, Project>;
  /** Task with its project and client, for labels and colours. */
  taskPath: (taskId: number) => TaskPath | undefined;
  /** All tasks with paths, sorted by client, project, task. */
  taskPaths: TaskPath[];
  timer: TimerApi;
}

const DataContext = createContext<Data | null>(null);

const indexById = <T extends { id: number }>(items: T[]) => new Map(items.map((i) => [i.id, i]));

/**
 * Subscribes once to the small, app-wide collections (clients, projects,
 * tasks, timer) so every component reads the same live data.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const clients = useChannel('clients', () => call('clients.list', {}), { sort: byName });
  const projects = useChannel('projects', () => call('projects.list', {}), { sort: byName });
  const tasks = useChannel('tasks', () => call('tasks.list', {}), { sort: byName });
  const timer = useTimer();

  const value = useMemo<Data>(() => {
    const clientById = indexById(clients.items);
    const projectById = indexById(projects.items);
    const paths = new Map<number, TaskPath>();
    for (const task of tasks.items) {
      const project = projectById.get(task.projectId);
      const client = project ? clientById.get(project.clientId) : undefined;
      const group = `${client?.name ?? '?'} / ${project?.name ?? '?'}`;
      paths.set(task.id, { task, project, client, group, label: `${group} / ${task.name}` });
    }
    const taskPaths = [...paths.values()].sort(
      (a, b) => a.group.localeCompare(b.group) || a.task.name.localeCompare(b.task.name),
    );
    return {
      clients: clients.items,
      projects: projects.items,
      tasks: tasks.items,
      loading: clients.loading || projects.loading || tasks.loading,
      error: clients.error ?? projects.error ?? tasks.error,
      clientById,
      projectById,
      taskPath: (id) => paths.get(id),
      taskPaths,
      timer,
    };
  }, [clients.items, clients.loading, clients.error, projects.items, projects.loading, projects.error,
      tasks.items, tasks.loading, tasks.error, timer]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): Data {
  const data = useContext(DataContext);
  if (!data) throw new Error('useData must be used inside <DataProvider>');
  return data;
}
