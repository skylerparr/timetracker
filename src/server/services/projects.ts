import type { MethodParsedInput } from '@shared/rpc';
import type { Project } from '@shared/schemas';
import type { ServiceContext } from './context';
import { deleteWithDescendants } from './hierarchy';
import { toProject, type ProjectRow } from './mappers';
import { insertRow, requireRow, updateRow } from './sql';

export function projectService(ctx: ServiceContext) {
  return {
    list(input: MethodParsedInput<'projects.list'>): Project[] {
      const rows = ctx.db
        .prepare(
          `SELECT * FROM projects WHERE (@clientId IS NULL OR client_id = @clientId)
           ORDER BY name COLLATE NOCASE, id`,
        )
        .all({ clientId: input.clientId ?? null }) as ProjectRow[];
      return rows.map(toProject);
    },

    get(id: number): Project {
      return toProject(requireRow<ProjectRow>(ctx, 'projects', id));
    },

    create(input: MethodParsedInput<'projects.create'>): Project {
      return ctx.tx((emit) => {
        requireRow(ctx, 'clients', input.clientId);
        const row = insertRow<ProjectRow>(ctx, 'projects', {
          client_id: input.clientId,
          name: input.name,
          color: input.color,
        });
        const project = toProject(row);
        emit({ channel: 'projects', op: 'created', data: project });
        return project;
      });
    },

    update(input: MethodParsedInput<'projects.update'>): Project {
      return ctx.tx((emit) => {
        requireRow(ctx, 'projects', input.id);
        if (input.clientId !== undefined) requireRow(ctx, 'clients', input.clientId);
        const row = updateRow<ProjectRow>(ctx, 'projects', input.id, {
          client_id: input.clientId,
          name: input.name,
          color: input.color,
        });
        const project = toProject(row);
        emit({ channel: 'projects', op: 'updated', data: project });
        return project;
      });
    },

    delete(input: MethodParsedInput<'projects.delete'>) {
      return deleteWithDescendants(ctx, 'projects', input.id, input.cascade);
    },
  };
}
