import { useMemo, useState } from 'react';
import type { DayReportRow, ProjectReportRow } from '@shared/schemas';
import { Bar, PageHeader, Panel, Stat } from '../components/Layout';
import { ColorDot } from '../components/Indicators';
import { RangePicker, rangeFromPreset, type RangeValue } from '../components/RangePicker';
import { DataTable, type Column } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/Feedback';
import { Select } from '../components/ui/Select';
import { useQuery, type QueryOptions } from '../hooks/useRpc';
import { formatDay, formatDuration, formatHours, fromDayKey, utcOffsetMinutes } from '../lib/time';
import { useData } from '../state/DataProvider';
import styles from './ReportsPage.module.css';

const REFRESH_ON = ['timeEntries', 'tasks', 'projects', 'clients'] as const;
const empty = <EmptyState title="No time tracked in this range" />;

export function ReportsPage() {
  const { clients, timer } = useData();
  const [range, setRange] = useState<RangeValue>(() => rangeFromPreset('thisWeek'));
  const [clientId, setClientId] = useState<number>();

  // Totals come from the server. While a timer runs, refresh every 30 s so it counts up.
  const opts: QueryOptions = { refreshOn: REFRESH_ON, intervalMs: timer.state?.running ? 30_000 : undefined };
  const input = { ...range.range, clientId };
  const byProject = useQuery('reports.byProject', input, opts);
  const byDay = useQuery('reports.byDay', { ...input, utcOffsetMinutes: utcOffsetMinutes() }, opts);

  const projectRows = byProject.data?.rows ?? [];
  const dayRows = byDay.data?.rows ?? [];
  const totalMs = byProject.data?.totalMs ?? 0;
  const maxProject = Math.max(0, ...projectRows.map((r) => r.totalMs));
  const maxDay = Math.max(0, ...dayRows.map((r) => r.totalMs));

  const projectColumns: Column<ProjectReportRow>[] = useMemo(
    () => [
      {
        key: 'project',
        header: 'Project',
        render: (r) => (
          <span className={styles.name}>
            <ColorDot color={r.color} />
            <span>
              <strong>{r.projectName}</strong>
              <span className={styles.muted}> · {r.clientName}</span>
            </span>
          </span>
        ),
      },
      { key: 'bar', header: 'Share', width: '30%', render: (r) => <Bar value={r.totalMs} max={maxProject} color={r.color} /> },
      { key: 'entries', header: 'Entries', align: 'right', width: '6rem', render: (r) => r.entryCount },
      { key: 'hours', header: 'Hours', align: 'right', width: '6rem', render: (r) => formatHours(r.totalMs) },
      { key: 'total', header: 'Time', align: 'right', width: '7rem', render: (r) => formatDuration(r.totalMs) },
    ],
    [maxProject],
  );

  const dayColumns: Column<DayReportRow>[] = useMemo(
    () => [
      { key: 'date', header: 'Day', render: (r) => formatDay(fromDayKey(r.date)) },
      { key: 'bar', header: 'Share', width: '30%', render: (r) => <Bar value={r.totalMs} max={maxDay} /> },
      { key: 'entries', header: 'Entries', align: 'right', width: '6rem', render: (r) => r.entryCount },
      { key: 'hours', header: 'Hours', align: 'right', width: '6rem', render: (r) => formatHours(r.totalMs) },
      { key: 'total', header: 'Time', align: 'right', width: '7rem', render: (r) => formatDuration(r.totalMs) },
    ],
    [maxDay],
  );

  const totalsFooter = (rows: { entryCount: number }[]) => [
    'Total',
    null,
    rows.reduce((n, r) => n + r.entryCount, 0),
    formatHours(totalMs),
    formatDuration(totalMs),
  ];

  return (
    <>
      <PageHeader
        title="Reports"
        description="Totals are computed on the server and update live as entries change."
        actions={
          <>
            <Select
              aria-label="Client"
              value={clientId}
              options={clients.map((c) => ({ value: c.id, label: c.name }))}
              placeholder="All clients"
              onChange={setClientId}
            />
            <RangePicker value={range} onChange={setRange} />
          </>
        }
      />

      <div className={styles.stats}>
        <Panel>
          <Stat label="Total" value={formatDuration(totalMs)} hint={`${formatHours(totalMs)} hours`} />
        </Panel>
        <Panel>
          <Stat label="Projects" value={projectRows.length} hint={projectRows[0] ? `Top: ${projectRows[0].projectName}` : '—'} />
        </Panel>
        <Panel>
          <Stat
            label="Daily average"
            value={formatDuration(dayRows.length ? totalMs / dayRows.length : 0)}
            hint={`over ${dayRows.length} tracked day${dayRows.length === 1 ? '' : 's'}`}
          />
        </Panel>
      </div>

      <Panel title="By project">
        <DataTable
          rows={projectRows}
          columns={projectColumns}
          rowKey={(r) => r.projectId}
          loading={byProject.loading}
          error={byProject.error}
          onRetry={byProject.refetch}
          empty={empty}
          footer={totalsFooter(projectRows)}
        />
      </Panel>

      <Panel title="By day">
        <DataTable
          rows={dayRows}
          columns={dayColumns}
          rowKey={(r) => r.date}
          loading={byDay.loading}
          error={byDay.error}
          onRetry={byDay.refetch}
          empty={empty}
          footer={totalsFooter(dayRows)}
        />
      </Panel>
    </>
  );
}
