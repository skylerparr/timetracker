import type { MethodParsedInput } from '@shared/rpc';
import type { Client } from '@shared/schemas';
import type { ServiceContext } from './context';
import { deleteWithDescendants } from './hierarchy';
import { toClient, type ClientRow } from './mappers';
import { insertRow, requireRow, updateRow } from './sql';

export function clientService(ctx: ServiceContext) {
  return {
    list(): Client[] {
      const rows = ctx.db.prepare('SELECT * FROM clients ORDER BY name COLLATE NOCASE, id').all() as ClientRow[];
      return rows.map(toClient);
    },

    get(id: number): Client {
      return toClient(requireRow<ClientRow>(ctx, 'clients', id));
    },

    create(input: MethodParsedInput<'clients.create'>): Client {
      return ctx.tx((emit) => {
        const client = toClient(insertRow<ClientRow>(ctx, 'clients', { name: input.name, notes: input.notes }));
        emit({ channel: 'clients', op: 'created', data: client });
        return client;
      });
    },

    update(input: MethodParsedInput<'clients.update'>): Client {
      return ctx.tx((emit) => {
        requireRow(ctx, 'clients', input.id);
        const row = updateRow<ClientRow>(ctx, 'clients', input.id, { name: input.name, notes: input.notes });
        const client = toClient(row);
        emit({ channel: 'clients', op: 'updated', data: client });
        return client;
      });
    },

    delete(input: MethodParsedInput<'clients.delete'>) {
      return deleteWithDescendants(ctx, 'clients', input.id, input.cascade);
    },
  };
}
