import { useMemo, useState } from 'react';
import { ProjectCreateSchema, type Project } from '@shared/schemas';
import { call } from '../api/rpc';
import { CrudPage } from '../components/CrudPage';
import type { FieldDef } from '../components/EntityForm';
import { ColorDot } from '../components/Indicators';
import { Select } from '../components/ui/Select';
import { useData } from '../state/DataProvider';

interface Values extends Record<string, unknown> {
  clientId: number | undefined;
  name: string;
  color: string;
}

const PALETTE = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#64748b'];

export function ProjectsPage() {
  const { clients, projects, tasks, clientById, loading, error } = useData();
  const [clientFilter, setClientFilter] = useState<number>();

  const clientOptions = useMemo(() => clients.map((c) => ({ value: c.id, label: c.name })), [clients]);
  const fields: FieldDef<Values>[] = [
    { name: 'name', label: 'Name', placeholder: 'Website redesign', autoFocus: true },
    { name: 'clientId', label: 'Client', kind: 'select', options: clientOptions, placeholder: 'Choose a client…' },
    { name: 'color', label: 'Colour', kind: 'color' },
  ];
  const items = clientFilter ? projects.filter((p) => p.clientId === clientFilter) : projects;
  const taskCount = (id: number) => tasks.filter((t) => t.projectId === id).length;

  return (
    <CrudPage<Project, Values>
      title="Projects"
      noun="project"
      description="Projects belong to a client. The colour is used in the timer and reports."
      items={items}
      loading={loading}
      error={error}
      schema={ProjectCreateSchema}
      fields={fields}
      blockedReason={clients.length === 0 && !loading ? 'Add a client first.' : undefined}
      emptyValues={() => ({
        clientId: clientFilter ?? (clients.length === 1 ? clients[0]!.id : undefined),
        name: '',
        color: PALETTE[projects.length % PALETTE.length]!,
      })}
      toValues={(p) => ({ clientId: p.clientId, name: p.name, color: p.color })}
      create={(v) => call('projects.create', { ...v, clientId: v.clientId! })}
      update={(p, v) => call('projects.update', { id: p.id, ...v })}
      remove={(p, cascade) => call('projects.delete', { id: p.id, cascade })}
      nameOf={(p) => p.name}
      toolbar={
        <Select
          aria-label="Filter by client"
          value={clientFilter}
          options={clientOptions}
          placeholder="All clients"
          onChange={setClientFilter}
        />
      }
      columns={[
        {
          key: 'name',
          header: 'Name',
          render: (p) => (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <ColorDot color={p.color} />
              <strong>{p.name}</strong>
            </span>
          ),
        },
        { key: 'client', header: 'Client', render: (p) => clientById.get(p.clientId)?.name ?? '—' },
        { key: 'tasks', header: 'Tasks', align: 'right', width: '6rem', render: (p) => taskCount(p.id) },
      ]}
    />
  );
}
