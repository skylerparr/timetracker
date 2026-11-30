import type { Handlers } from './registry';

/**
 * Thin adapters from validated RPC input to services. Business rules live in
 * the services; schemas and docs live in `@shared/rpc`.
 */
export const handlers: Handlers = {
  'system.ping': (_input, { version, clock }) => ({
    message: 'pong',
    serverNow: new Date(clock()).toISOString(),
    version,
  }),

  'clients.list': (_input, { services }) => services.clients.list(),
  'clients.get': ({ id }, { services }) => services.clients.get(id),
  'clients.create': (input, { services }) => services.clients.create(input),
  'clients.update': (input, { services }) => services.clients.update(input),
  'clients.delete': (input, { services }) => services.clients.delete(input),

  'projects.list': (input, { services }) => services.projects.list(input),
  'projects.get': ({ id }, { services }) => services.projects.get(id),
  'projects.create': (input, { services }) => services.projects.create(input),
  'projects.update': (input, { services }) => services.projects.update(input),
  'projects.delete': (input, { services }) => services.projects.delete(input),

  'tasks.list': (input, { services }) => services.tasks.list(input),
  'tasks.get': ({ id }, { services }) => services.tasks.get(id),
  'tasks.create': (input, { services }) => services.tasks.create(input),
  'tasks.update': (input, { services }) => services.tasks.update(input),
  'tasks.delete': (input, { services }) => services.tasks.delete(input),

  'timeEntries.list': (input, { services }) => services.timeEntries.list(input),
  'timeEntries.get': ({ id }, { services }) => services.timeEntries.get(id),
  'timeEntries.create': (input, { services }) => services.timeEntries.create(input),
  'timeEntries.update': (input, { services }) => services.timeEntries.update(input),
  'timeEntries.delete': ({ id }, { services }) => services.timeEntries.delete(id),

  'timer.current': (_input, { services }) => services.timer.current(),
  'timer.start': (input, { services }) => services.timer.start(input),
  'timer.stop': (_input, { services }) => services.timer.stop(),

  'reports.byProject': (input, { services }) => services.reports.byProject(input),
  'reports.byDay': (input, { services }) => services.reports.byDay(input),
};
