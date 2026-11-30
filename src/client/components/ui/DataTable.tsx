import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import styles from './DataTable.module.css';
import { EmptyState, ErrorMessage, Loading } from './Feedback';

export interface Column<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  align?: 'left' | 'right';
  /** CSS width, e.g. '8rem' or '30%'. */
  width?: string;
}

export interface DataTableProps<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string | number;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  empty?: ReactNode;
  /** Rendered in a <tfoot> row (e.g. totals); one node per column. */
  footer?: ReactNode[];
}

/** Generic table with loading, error and empty states. */
export function DataTable<T>({ rows, columns, rowKey, loading, error, onRetry, empty, footer }: DataTableProps<T>) {
  if (error) return <ErrorMessage error={error} onRetry={onRetry} />;
  if (loading && rows.length === 0) return <Loading />;
  if (rows.length === 0) return <>{empty ?? <EmptyState title="Nothing here yet" />}</>;

  const alignClass = (c: Column<T>) => cx(c.align === 'right' && styles.right);
  return (
    <div className={styles.wrap}>
      <table className={cx(styles.table, loading && styles.stale)}>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={alignClass(c)} style={{ width: c.width }}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((c) => (
                <td key={c.key} className={alignClass(c)}>
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && (
          <tfoot>
            <tr>
              {columns.map((c, i) => (
                <td key={c.key} className={alignClass(c)}>
                  {footer[i]}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
