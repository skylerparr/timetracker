import { TimeEntryCreateSchema, type TimeEntry } from '@shared/schemas';
import { call } from '../../api/rpc';
import { serverClock } from '../../lib/clock';
import { EntityForm, type FieldDef } from '../EntityForm';
import { useTaskOptions } from '../TaskSelect';
import { Modal } from '../ui/Modal';

interface Values extends Record<string, unknown> {
  taskId: number | undefined;
  startedAt: string | undefined;
  endedAt: string | undefined;
  notes: string;
  tags: string[];
}

export type EditorTarget = { mode: 'create' } | { mode: 'edit'; entry: TimeEntry } | null;

const RunningSchema = TimeEntryCreateSchema.omit({ endedAt: true });

/** Rounded-to-the-minute server time, offset by `minutes`. */
const serverMinute = (minutes: number) => {
  const now = Math.floor(serverClock.now() / 60_000) * 60_000;
  return new Date(now + minutes * 60_000).toISOString();
};

/** Create a manual entry, or edit any entry (the running one cannot get an end time). */
export function EntryEditor({
  target,
  onClose,
  tagSuggestions,
}: {
  target: EditorTarget;
  onClose: () => void;
  tagSuggestions?: string[];
}) {
  const taskOptions = useTaskOptions();
  const entry = target?.mode === 'edit' ? target.entry : null;
  const running = entry?.endedAt === null;

  const fields: FieldDef<Values>[] = [
    { name: 'taskId', label: 'Task', kind: 'select', options: taskOptions, placeholder: 'Choose a task…', wide: true },
    { name: 'startedAt', label: 'Start', kind: 'datetime' },
    ...(running
      ? []
      : [{ name: 'endedAt', label: 'End', kind: 'datetime' } satisfies FieldDef<Values>]),
    { name: 'notes', label: 'Notes', kind: 'textarea', placeholder: 'What did you work on?' },
    { name: 'tags', label: 'Tags', kind: 'tags', suggestions: tagSuggestions },
  ];

  const initial: Values = entry
    ? { taskId: entry.taskId, startedAt: entry.startedAt, endedAt: entry.endedAt ?? undefined, notes: entry.notes, tags: entry.tags }
    : { taskId: undefined, startedAt: serverMinute(-60), endedAt: serverMinute(0), notes: '', tags: [] };

  const submit = async (v: Values) => {
    if (entry) {
      await call('timeEntries.update', {
        id: entry.id,
        taskId: v.taskId,
        startedAt: v.startedAt,
        endedAt: running ? undefined : v.endedAt,
        notes: v.notes,
        tags: v.tags,
      });
    } else {
      await call('timeEntries.create', { ...v, taskId: v.taskId!, startedAt: v.startedAt!, endedAt: v.endedAt! });
    }
    onClose();
  };

  return (
    <Modal
      open={target !== null}
      title={entry ? (running ? 'Edit running entry' : 'Edit time entry') : 'Add time entry'}
      onClose={onClose}
    >
      {target && (
        <EntityForm<Values>
          key={entry?.id ?? 'new'}
          fields={fields}
          initial={initial}
          schema={running ? RunningSchema : TimeEntryCreateSchema}
          submitLabel={entry ? 'Save changes' : 'Add entry'}
          onCancel={onClose}
          onSubmit={submit}
        />
      )}
    </Modal>
  );
}
