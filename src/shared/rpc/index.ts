import type { z } from 'zod';
import { clientMethods } from './methods/clients';
import { projectMethods } from './methods/projects';
import { reportMethods } from './methods/reports';
import { systemMethods } from './methods/system';
import { taskMethods } from './methods/tasks';
import { timeEntryMethods } from './methods/timeEntries';
import { timerMethods } from './methods/timer';

export * from './contract';

/** The complete RPC contract: one entry per `POST /rpc/<name>` endpoint. */
export const methods = {
  ...systemMethods,
  ...clientMethods,
  ...projectMethods,
  ...taskMethods,
  ...timeEntryMethods,
  ...timerMethods,
  ...reportMethods,
};

export type Methods = typeof methods;
export type MethodName = keyof Methods;

/** What the caller sends (defaults optional). */
export type MethodInput<N extends MethodName> = z.input<Methods[N]['input']>;
/** What the handler receives (after parsing and defaults). */
export type MethodParsedInput<N extends MethodName> = z.output<Methods[N]['input']>;
/** What the caller receives. */
export type MethodOutput<N extends MethodName> = z.output<Methods[N]['output']>;

export const methodNames = Object.keys(methods) as MethodName[];

export function isMethodName(name: string): name is MethodName {
  return Object.prototype.hasOwnProperty.call(methods, name);
}

/** Namespace descriptions used for docs grouping. */
export const namespaces: Record<string, string> = {
  system: 'Service health and metadata.',
  clients: 'Clients are the top of the hierarchy: client → project → task → time entry.',
  projects: 'Projects belong to a client and carry a display colour.',
  tasks: 'Tasks belong to a project. Time is always tracked against a task.',
  timeEntries: 'Completed and running blocks of time. All instants are UTC ISO-8601 strings.',
  timer: 'The single server-side timer. The server stamps all start and stop times.',
  reports: 'Aggregated totals computed in SQL.',
};
