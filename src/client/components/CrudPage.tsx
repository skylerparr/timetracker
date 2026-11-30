import { useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { RpcError } from '@shared/errors';
import type { DeleteResult } from '@shared/schemas';
import { EntityForm, type FieldDef } from './EntityForm';
import { Button } from './ui/Button';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { DataTable, type Column } from './ui/DataTable';
import { EmptyState } from './ui/Feedback';
import { Modal } from './ui/Modal';
import { PageHeader, Panel } from './Layout';

export interface CrudPageProps<T extends { id: number }, V extends Record<string, unknown>> {
  title: string;
  /** Lower-case singular noun, e.g. "client". */
  noun: string;
  description?: ReactNode;
  items: T[];
  loading: boolean;
  error: unknown;
  onRetry?: () => void;
  columns: Column<T>[];
  fields: FieldDef<V>[];
  /** Shared create schema, used for client-side validation in both dialogs. */
  schema: z.ZodType;
  emptyValues: () => V;
  toValues: (item: T) => V;
  create: (values: V) => Promise<unknown>;
  update: (item: T, values: V) => Promise<unknown>;
  remove: (item: T, cascade: boolean) => Promise<DeleteResult>;
  nameOf: (item: T) => string;
  toolbar?: ReactNode;
  /** When set, creating is disabled and this explains why (e.g. "Add a client first"). */
  blockedReason?: string;
}

type Editing<T> = { mode: 'create' } | { mode: 'edit'; item: T } | null;
type Deleting<T> = { item: T; childCounts?: Record<string, number> } | null;

const plural = (n: number, noun: string) => `${n} ${n === 1 ? noun.replace(/ies$/, 'y').replace(/s$/, '') : noun}`;
const describeCounts = (counts: Record<string, number>) =>
  Object.entries(counts)
    .map(([k, n]) => plural(n, k === 'timeEntries' ? 'time entries' : k))
    .join(', ');

/**
 * Complete list/create/edit/delete screen for one entity type. Lists update
 * live because `items` comes from a channel subscription.
 */
export function CrudPage<T extends { id: number }, V extends Record<string, unknown>>(p: CrudPageProps<T, V>) {
  const [editing, setEditing] = useState<Editing<T>>(null);
  const [deleting, setDeleting] = useState<Deleting<T>>(null);
  const close = () => setEditing(null);

  const confirmDelete = async () => {
    if (!deleting) return;
    const cascade = deleting.childCounts !== undefined;
    try {
      await p.remove(deleting.item, cascade);
      setDeleting(null);
    } catch (err) {
      const details = err instanceof RpcError ? (err.details as { childCounts?: Record<string, number> }) : undefined;
      if (!cascade && err instanceof RpcError && err.code === 'CONFLICT' && details?.childCounts) {
        setDeleting({ item: deleting.item, childCounts: details.childCounts });
        return;
      }
      throw err;
    }
  };

  const columns: Column<T>[] = [
    ...p.columns,
    {
      key: '_actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      width: '10rem',
      render: (item) => (
        <>
          <Button size="sm" variant="ghost" onClick={() => setEditing({ mode: 'edit', item })}>
            Edit
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDeleting({ item })}>
            Delete
          </Button>
        </>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={p.title}
        description={p.description}
        actions={
          <>
            {p.toolbar}
            <Button
              variant="primary"
              disabled={Boolean(p.blockedReason)}
              title={p.blockedReason}
              onClick={() => setEditing({ mode: 'create' })}
            >
              New {p.noun}
            </Button>
          </>
        }
      />
      <Panel>
        <DataTable
          rows={p.items}
          columns={columns}
          rowKey={(r) => r.id}
          loading={p.loading}
          error={p.error}
          onRetry={p.onRetry}
          empty={<EmptyState title={`No ${p.title.toLowerCase()} yet`}>{p.blockedReason ?? `Create your first ${p.noun}.`}</EmptyState>}
        />
      </Panel>

      <Modal open={editing !== null} title={editing?.mode === 'edit' ? `Edit ${p.noun}` : `New ${p.noun}`} onClose={close}>
        {editing && (
          <EntityForm<V>
            key={editing.mode === 'edit' ? editing.item.id : 'new'}
            fields={p.fields}
            schema={p.schema}
            initial={editing.mode === 'edit' ? p.toValues(editing.item) : p.emptyValues()}
            submitLabel={editing.mode === 'edit' ? 'Save changes' : `Create ${p.noun}`}
            onCancel={close}
            onSubmit={async (values) => {
              if (editing.mode === 'edit') await p.update(editing.item, values);
              else await p.create(values);
              close();
            }}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        key={deleting ? `${deleting.item.id}-${deleting.childCounts ? 'cascade' : 'plain'}` : 'none'}
        title={`Delete ${p.noun}?`}
        confirmLabel={deleting?.childCounts ? 'Delete everything' : 'Delete'}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
      >
        {deleting &&
          (deleting.childCounts ? (
            <p>
              <strong>{p.nameOf(deleting.item)}</strong> still has {describeCounts(deleting.childCounts)}. Deleting it
              removes all of them permanently.
            </p>
          ) : (
            <p>
              Delete <strong>{p.nameOf(deleting.item)}</strong>? This cannot be undone.
            </p>
          ))}
      </ConfirmDialog>
    </>
  );
}
