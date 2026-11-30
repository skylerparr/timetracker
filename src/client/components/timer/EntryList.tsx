import { useMemo } from 'react';
import type { TimeEntry } from '@shared/schemas';
import { useNow } from '../../hooks/useNow';
import { dayKey, entryDuration, formatDay, formatDuration, formatTime, fromDayKey } from '../../lib/time';
import { useData } from '../../state/DataProvider';
import { ColorDot, DurationLabel } from '../Indicators';
import { Tags } from '../TagInput';
import { Button } from '../ui/Button';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback';
import styles from './Timer.module.css';

export interface EntryListProps {
  entries: TimeEntry[];
  loading: boolean;
  error: unknown;
  onRetry?: () => void;
  onEdit: (entry: TimeEntry) => void;
  onDelete: (entry: TimeEntry) => void;
  onResume: (entry: TimeEntry) => void;
}

/** Entries grouped by local day (newest first) with per-day totals. */
export function EntryList({ entries, loading, error, onRetry, onEdit, onDelete, onResume }: EntryListProps) {
  const { taskPath } = useData();
  const anyRunning = entries.some((e) => e.endedAt === null);
  const now = useNow(1000, anyRunning);

  const days = useMemo(() => {
    const groups = new Map<string, TimeEntry[]>();
    for (const e of entries) {
      const key = dayKey(e.startedAt);
      groups.set(key, [...(groups.get(key) ?? []), e]);
    }
    return [...groups];
  }, [entries]);

  if (error) return <ErrorMessage error={error} onRetry={onRetry} />;
  if (loading && entries.length === 0) return <Loading label="Loading entries…" />;
  if (entries.length === 0) {
    return <EmptyState title="No time tracked in this range">Start the timer or add an entry manually.</EmptyState>;
  }

  return (
    <div className={styles.days}>
      {days.map(([key, items]) => (
        <section key={key} className={styles.day}>
          <header className={styles.dayHeader}>
            <h3>{formatDay(fromDayKey(key))}</h3>
            <span className={styles.duration}>
              {formatDuration(items.reduce((sum, e) => sum + entryDuration(e, now), 0))}
            </span>
          </header>
          <ul className={styles.entries}>
            {items.map((e) => {
              const path = taskPath(e.taskId);
              return (
                <li key={e.id} className={styles.entry}>
                  <span className={styles.entryTask}>
                    {path?.project && <ColorDot color={path.project.color} title={path.project.name} />}
                    <span>
                      <strong>{path?.task.name ?? `Task ${e.taskId}`}</strong>
                      <span className={styles.muted}> · {path?.group}</span>
                      <span className={styles.entryNotes}>
                        {e.notes} <Tags tags={e.tags} />
                      </span>
                    </span>
                  </span>
                  <span className={styles.muted}>
                    {formatTime(e.startedAt)} – {e.endedAt ? formatTime(e.endedAt) : 'now'}
                  </span>
                  <DurationLabel startedAt={e.startedAt} endedAt={e.endedAt} className={styles.duration} />
                  <span className={styles.entryActions}>
                    {e.endedAt && (
                      <Button size="sm" variant="ghost" title="Start a new timer like this" onClick={() => onResume(e)}>
                        ▶
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => onEdit(e)}>
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => onDelete(e)}>
                      Delete
                    </Button>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
