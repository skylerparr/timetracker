import { useState, type FormEvent } from 'react';
import type { TimeEntry } from '@shared/schemas';
import { useAction } from '../../hooks/useRpc';
import { formatTime } from '../../lib/time';
import { useData } from '../../state/DataProvider';
import { ColorDot, DurationLabel } from '../Indicators';
import { TaskSelect } from '../TaskSelect';
import { TagInput, Tags } from '../TagInput';
import { Button } from '../ui/Button';
import { ErrorMessage } from '../ui/Feedback';
import styles from './Timer.module.css';

export interface TimerBarProps {
  /** Tags used before, offered as suggestions. */
  tagSuggestions?: string[];
  onEditRunning?: (entry: TimeEntry) => void;
}

/**
 * Start/stop control for the single server-side timer. Starting while a
 * timer runs switches tasks (the server stops the old entry atomically).
 */
export function TimerBar({ tagSuggestions, onEditRunning }: TimerBarProps) {
  const { timer, taskPath } = useData();
  const running = timer.state?.running ?? null;
  const path = running ? taskPath(running.taskId) : undefined;

  const [taskId, setTaskId] = useState<number>();
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const start = useAction(timer.start);
  const stop = useAction(timer.stop);

  const onStart = async (e: FormEvent) => {
    e.preventDefault();
    if (!taskId) return;
    if (await start.run({ taskId, notes, tags })) {
      setNotes('');
      setTags([]);
    }
  };

  return (
    <div className={styles.timerBar}>
      {running && (
        <div className={styles.running} style={{ borderColor: path?.project?.color }}>
          <div className={styles.runningInfo}>
            <span className={styles.runningLabel}>
              {path?.project && <ColorDot color={path.project.color} />}
              <strong>{path?.task.name ?? `Task ${running.taskId}`}</strong>
              <span className={styles.muted}>{path?.group}</span>
            </span>
            <span className={styles.muted}>
              {running.notes || 'No notes'} · started {formatTime(running.startedAt)} <Tags tags={running.tags} />
            </span>
          </div>
          <DurationLabel startedAt={running.startedAt} endedAt={null} format="clock" className={styles.bigClock} />
          {onEditRunning && (
            <Button variant="ghost" onClick={() => onEditRunning(running)}>
              Edit
            </Button>
          )}
          <Button variant="danger" size="lg" loading={stop.pending} onClick={() => void stop.run()}>
            ■ Stop
          </Button>
        </div>
      )}

      <form className={styles.startForm} onSubmit={onStart}>
        <TaskSelect aria-label="Task" value={taskId} onChange={setTaskId} className={styles.taskSelect} />
        <input
          aria-label="Notes"
          placeholder="What are you working on?"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={styles.notes}
        />
        <TagInput value={tags} onChange={setTags} suggestions={tagSuggestions} className={styles.tags} />
        <Button type="submit" variant="primary" size="lg" disabled={!taskId} loading={start.pending}>
          {running ? '⇄ Switch' : '▶ Start'}
        </Button>
      </form>
      {(start.error ?? stop.error) != null && <ErrorMessage error={start.error ?? stop.error} />}
    </div>
  );
}
