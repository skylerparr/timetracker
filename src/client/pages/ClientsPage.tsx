import { ClientCreateSchema, type Client } from '@shared/schemas';
import { call } from '../api/rpc';
import { CrudPage } from '../components/CrudPage';
import type { FieldDef } from '../components/EntityForm';
import { useData } from '../state/DataProvider';

interface Values extends Record<string, unknown> {
  name: string;
  notes: string;
}

const fields: FieldDef<Values>[] = [
  { name: 'name', label: 'Name', placeholder: 'Acme Corp', autoFocus: true },
  { name: 'notes', label: 'Notes', kind: 'textarea', placeholder: 'Billing details, contacts…' },
];

export function ClientsPage() {
  const { clients, projects, loading, error } = useData();
  const projectCount = (id: number) => projects.filter((p) => p.clientId === id).length;

  return (
    <CrudPage<Client, Values>
      title="Clients"
      noun="client"
      description="Who you work for. Each client has projects, and projects have tasks."
      items={clients}
      loading={loading}
      error={error}
      schema={ClientCreateSchema}
      fields={fields}
      emptyValues={() => ({ name: '', notes: '' })}
      toValues={(c) => ({ name: c.name, notes: c.notes })}
      create={(v) => call('clients.create', v)}
      update={(c, v) => call('clients.update', { id: c.id, ...v })}
      remove={(c, cascade) => call('clients.delete', { id: c.id, cascade })}
      nameOf={(c) => c.name}
      columns={[
        { key: 'name', header: 'Name', render: (c) => <strong>{c.name}</strong> },
        { key: 'notes', header: 'Notes', render: (c) => c.notes || '—' },
        { key: 'projects', header: 'Projects', align: 'right', width: '7rem', render: (c) => projectCount(c.id) },
      ]}
    />
  );
}
