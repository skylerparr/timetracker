import { useNow } from '../hooks/useNow';
import { useSocketStatus } from '../hooks/useSocketStatus';
import { cx } from '../lib/cx';
import { entryDuration, formatDuration } from '../lib/time';
import styles from './common.module.css';

export interface DurationLabelProps {
  startedAt: string;
  endedAt: string | null;
  format?: 'short' | 'clock';
  className?: string;
}

/** Duration of an entry. Running entries tick every second using the server-corrected clock. */
export function DurationLabel({ startedAt, endedAt, format = 'short', className }: DurationLabelProps) {
  const running = endedAt === null;
  const now = useNow(1000, running);
  return (
    <span className={cx(styles.duration, running && styles.live, className)}>
      {formatDuration(entryDuration({ startedAt, endedAt }, now), format)}
    </span>
  );
}

export function ColorDot({ color, title }: { color: string; title?: string }) {
  return <span className={styles.dot} style={{ background: color }} title={title} aria-hidden={!title} />;
}

const statusLabels = {
  open: 'Live',
  connecting: 'Connecting…',
  closed: 'Offline – reconnecting',
} as const;

/** Shows whether real-time updates are flowing. */
export function ConnectionBadge() {
  const status = useSocketStatus();
  return (
    <span className={cx(styles.badge, styles[status])} role="status" title={`WebSocket: ${status}`}>
      <span className={styles.dot} aria-hidden />
      {statusLabels[status]}
    </span>
  );
}
