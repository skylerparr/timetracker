import { useMemo, useState } from 'react';
import { TaskCreateSchema, type Task } from '@shared/schemas';
import { call } from '../api/rpc';
import { CrudPage } from '../components/CrudPage';
import type { FieldDef } from '../components/EntityForm';
import { ColorDot } from '../components/Indicators';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
import { useData } from '../state/DataProvider';

interface Values extends Record<string, unknown> {
  projectId: number | undefined;
  name: string;
}

export function TasksPage() {
  const { projects, tasks, projectById, clientById, timer, loading, error } = useData();
  const [projectFilter, setProjectFilter] = useState<number>();

  const projectOptions = useMemo(
    () =>
      projects
        .map((p) => ({ value: p.id, label: p.name, group: clientById.get(p.clientId)?.name ?? '?' }))
        .sort((a, b) => a.group.localeCompare(b.group)),
    [projects, clientById],
  );
  const fields: FieldDef<Values>[] = [
    { name: 'name', label: 'Name', placeholder: 'Landing page', autoFocus: true },
    { name: 'projectId', label: 'Project', kind: 'select', options: projectOptions, placeholder: 'Choose a project…', wide: true },
  ];
  const items = projectFilter ? tasks.filter((t) => t.projectId === projectFilter) : tasks;
  const runningTaskId = timer.state?.running?.taskId;

  return (
    <CrudPage<Task, Values>
      title="Tasks"
      noun="task"
      description="Time is always tracked against a task."
      items={items}
      loading={loading}
      error={error}
      schema={TaskCreateSchema}
      fields={fields}
      blockedReason={projects.length === 0 && !loading ? 'Add a project first.' : undefined}
      emptyValues={() => ({ projectId: projectFilter ?? (projects.length === 1 ? projects[0]!.id : undefined), name: '' })}
      toValues={(t) => ({ projectId: t.projectId, name: t.name })}
      create={(v) => call('tasks.create', { ...v, projectId: v.projectId! })}
      update={(t, v) => call('tasks.update', { id: t.id, ...v })}
      remove={(t, cascade) => call('tasks.delete', { id: t.id, cascade })}
      nameOf={(t) => t.name}
      toolbar={
        <Select
          aria-label="Filter by project"
          value={projectFilter}
          options={projectOptions}
          placeholder="All projects"
          onChange={setProjectFilter}
        />
      }
      columns={[
        { key: 'name', header: 'Name', render: (t) => <strong>{t.name}</strong> },
        {
          key: 'project',
          header: 'Project',
          render: (t) => {
            const project = projectById.get(t.projectId);
            if (!project) return '—';
            return (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                <ColorDot color={project.color} />
                {clientById.get(project.clientId)?.name} / {project.name}
              </span>
            );
          },
        },
        {
          key: 'track',
          header: <span className="sr-only">Track</span>,
          align: 'right',
          width: '7rem',
          render: (t) =>
            t.id === runningTaskId ? (
              <Button size="sm" onClick={() => void timer.stop()}>
                ■ Stop
              </Button>
            ) : (
              <Button size="sm" onClick={() => void timer.start({ taskId: t.id })}>
                ▶ Start
              </Button>
            ),
        },
      ]}
    />
  );
}
