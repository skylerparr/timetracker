import { useMemo, useState } from 'react';
import type { TimeEntry } from '@shared/schemas';
import { call } from '../api/rpc';
import { PageHeader, Panel } from '../components/Layout';
import { RangePicker, rangeFromPreset, type RangeValue } from '../components/RangePicker';
import { EntryEditor, type EditorTarget } from '../components/timer/EntryEditor';
import { EntryList } from '../components/timer/EntryList';
import { TimerBar } from '../components/timer/TimerBar';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ErrorMessage } from '../components/ui/Feedback';
import { useChannel } from '../hooks/useChannel';
import { useAction } from '../hooks/useRpc';
import { formatDuration, formatTime, overlaps } from '../lib/time';
import { useData } from '../state/DataProvider';

const newestFirst = (a: TimeEntry, b: TimeEntry) => b.startedAt.localeCompare(a.startedAt) || b.id - a.id;

export function TimerPage() {
  const { timer, taskPath, tasks } = useData();
  const [range, setRange] = useState<RangeValue>(() => rangeFromPreset('thisWeek'));
  const [editor, setEditor] = useState<EditorTarget>(null);
  const [deleting, setDeleting] = useState<TimeEntry | null>(null);
  const resume = useAction((e: TimeEntry) => timer.start({ taskId: e.taskId, notes: e.notes, tags: e.tags }));

  const { from, to } = range.range;
  const entries = useChannel('timeEntries', () => call('timeEntries.list', { from, to }), {
    key: `${from}|${to}`,
    filter: (e) => overlaps(e, { from, to }),
    sort: newestFirst,
  });

  const tagSuggestions = useMemo(
    () => [...new Set(entries.items.flatMap((e) => e.tags))].sort((a, b) => a.localeCompare(b)),
    [entries.items],
  );

  return (
    <>
      <PageHeader title="Timer" description="One timer runs at a time. The server records every start and stop." />
      <Panel>
        {tasks.length === 0 ? (
          <div style={{ padding: '1rem' }}>
            Create a client, a project and a task first: <a href="#/clients">Clients</a> →{' '}
            <a href="#/projects">Projects</a> → <a href="#/tasks">Tasks</a>.
          </div>
        ) : (
          <TimerBar tagSuggestions={tagSuggestions} onEditRunning={(entry) => setEditor({ mode: 'edit', entry })} />
        )}
      </Panel>

      <Panel
        title="Time entries"
        actions={
          <>
            <RangePicker value={range} onChange={setRange} />
            <Button onClick={() => setEditor({ mode: 'create' })} disabled={tasks.length === 0}>
              + Add entry
            </Button>
          </>
        }
      >
        {resume.error != null && <ErrorMessage error={resume.error} />}
        <EntryList
          entries={entries.items}
          loading={entries.loading}
          error={entries.error}
          onRetry={entries.refetch}
          onEdit={(entry) => setEditor({ mode: 'edit', entry })}
          onDelete={setDeleting}
          onResume={(e) => void resume.run(e)}
        />
      </Panel>

      <EntryEditor target={editor} onClose={() => setEditor(null)} tagSuggestions={tagSuggestions} />
      <ConfirmDialog
        open={deleting !== null}
        key={deleting?.id ?? 'none'}
        title="Delete time entry?"
        confirmLabel="Delete"
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          await call('timeEntries.delete', { id: deleting!.id });
          setDeleting(null);
        }}
      >
        {deleting && (
          <p>
            Delete <strong>{taskPath(deleting.taskId)?.label ?? 'this entry'}</strong> from{' '}
            {formatTime(deleting.startedAt)}
            {deleting.endedAt
              ? ` (${formatDuration(Date.parse(deleting.endedAt) - Date.parse(deleting.startedAt))})`
              : ' (running: this stops the timer)'}
            ?
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
