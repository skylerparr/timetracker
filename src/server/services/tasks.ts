import type { MethodParsedInput } from '@shared/rpc';
import type { Task } from '@shared/schemas';
import type { ServiceContext } from './context';
import { deleteWithDescendants } from './hierarchy';
import { toTask, type TaskRow } from './mappers';
import { insertRow, requireRow, updateRow } from './sql';

export function taskService(ctx: ServiceContext) {
  return {
    list(input: MethodParsedInput<'tasks.list'>): Task[] {
      const rows = ctx.db
        .prepare(
          `SELECT * FROM tasks WHERE (@projectId IS NULL OR project_id = @projectId)
           ORDER BY name COLLATE NOCASE, id`,
        )
        .all({ projectId: input.projectId ?? null }) as TaskRow[];
      return rows.map(toTask);
    },

    get(id: number): Task {
      return toTask(requireRow<TaskRow>(ctx, 'tasks', id));
    },

    create(input: MethodParsedInput<'tasks.create'>): Task {
      return ctx.tx((emit) => {
        requireRow(ctx, 'projects', input.projectId);
        const task = toTask(insertRow<TaskRow>(ctx, 'tasks', { project_id: input.projectId, name: input.name }));
        emit({ channel: 'tasks', op: 'created', data: task });
        return task;
      });
    },

    update(input: MethodParsedInput<'tasks.update'>): Task {
      return ctx.tx((emit) => {
        requireRow(ctx, 'tasks', input.id);
        if (input.projectId !== undefined) requireRow(ctx, 'projects', input.projectId);
        const row = updateRow<TaskRow>(ctx, 'tasks', input.id, { project_id: input.projectId, name: input.name });
        const task = toTask(row);
        emit({ channel: 'tasks', op: 'updated', data: task });
        return task;
      });
    },

    delete(input: MethodParsedInput<'tasks.delete'>) {
      return deleteWithDescendants(ctx, 'tasks', input.id, input.cascade);
    },
  };
}
