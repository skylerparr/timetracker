import type { ServiceContext } from './context';
import { clientService } from './clients';
import { projectService } from './projects';
import { reportService } from './reports';
import { taskService } from './tasks';
import { timeEntryService } from './timeEntries';
import { timerService } from './timer';

export function createServices(ctx: ServiceContext) {
  return {
    clients: clientService(ctx),
    projects: projectService(ctx),
    tasks: taskService(ctx),
    timeEntries: timeEntryService(ctx),
    timer: timerService(ctx),
    reports: reportService(ctx),
  };
}

export type Services = ReturnType<typeof createServices>;
