import type { ComponentType } from 'react';
import { ConnectionBadge, ColorDot, DurationLabel } from './components/Indicators';
import { Button } from './components/ui/Button';
import { ErrorMessage } from './components/ui/Feedback';
import { href, useHashRoute, type Route } from './hooks/useHashRoute';
import { cx } from './lib/cx';
import { ClientsPage } from './pages/ClientsPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ReportsPage } from './pages/ReportsPage';
import { TasksPage } from './pages/TasksPage';
import { TimerPage } from './pages/TimerPage';
import { useData } from './state/DataProvider';
import styles from './App.module.css';

const pages: Record<Route, { label: string; Component: ComponentType }> = {
  timer: { label: 'Timer', Component: TimerPage },
  reports: { label: 'Reports', Component: ReportsPage },
  clients: { label: 'Clients', Component: ClientsPage },
  projects: { label: 'Projects', Component: ProjectsPage },
  tasks: { label: 'Tasks', Component: TasksPage },
};

/** Compact running-timer indicator visible on every page. */
function HeaderTimer() {
  const { timer, taskPath } = useData();
  const running = timer.state?.running;
  if (!running) return <span className={styles.idle}>No timer running</span>;
  const path = taskPath(running.taskId);
  return (
    <span className={styles.headerTimer}>
      {path?.project && <ColorDot color={path.project.color} />}
      <a href={href('timer')} className={styles.headerTask}>
        {path?.task.name ?? 'Running'}
      </a>
      <DurationLabel startedAt={running.startedAt} endedAt={null} format="clock" />
      <Button size="sm" onClick={() => void timer.stop()}>
        ■
      </Button>
    </span>
  );
}

export function App() {
  const route = useHashRoute();
  const { error } = useData();
  const { Component } = pages[route];

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <a href={href('timer')} className={styles.brand}>
          ⏱ Time Tracker
        </a>
        <nav className={styles.nav} aria-label="Main">
          {(Object.keys(pages) as Route[]).map((r) => (
            <a key={r} href={href(r)} className={cx(styles.link, r === route && styles.active)} aria-current={r === route ? 'page' : undefined}>
              {pages[r].label}
            </a>
          ))}
        </nav>
        <div className={styles.status}>
          <HeaderTimer />
          <ConnectionBadge />
        </div>
      </header>
      <main className={styles.main}>
        {error != null && (
          <div className={styles.banner}>
            <ErrorMessage error={error} />
          </div>
        )}
        <Component />
      </main>
      <footer className={styles.footer}>
        <a href="/docs" target="_blank" rel="noreferrer">
          API docs
        </a>
      </footer>
    </div>
  );
}
