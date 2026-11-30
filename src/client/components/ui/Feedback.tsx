import type { ReactNode } from 'react';
import { RpcError } from '@shared/errors';
import { Button } from './Button';
import styles from './Feedback.module.css';

export function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Something went wrong';
}

/** Shows an RpcError (with validation issues) or any thrown value. */
export function ErrorMessage({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (!error) return null;
  const issues = error instanceof RpcError ? error.issues : [];
  return (
    <div className={styles.error} role="alert">
      <div>
        <strong>{errorText(error)}</strong>
        {issues.length > 0 && (
          <ul>
            {issues.map((issue, i) => (
              <li key={i}>
                {issue.path.length > 0 && <code>{issue.path.join('.')}</code>} {issue.message}
              </li>
            ))}
          </ul>
        )}
      </div>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className={styles.loading} role="status">
      <span className={styles.pulse} aria-hidden /> {label}
    </div>
  );
}

export function EmptyState({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className={styles.empty}>
      <strong>{title}</strong>
      {children && <div>{children}</div>}
    </div>
  );
}
