import type { Database } from 'better-sqlite3';

/**
 * Ordered schema migrations. The index + 1 is stored in `PRAGMA user_version`.
 * Never edit a released migration; append a new one instead.
 * All instants are stored as INTEGER epoch milliseconds (UTC).
 */
export const migrations: string[] = [
  // 1: clients
  `CREATE TABLE clients (
     id         INTEGER PRIMARY KEY,
     name       TEXT    NOT NULL,
     notes      TEXT    NOT NULL DEFAULT '',
     created_at INTEGER NOT NULL,
     updated_at INTEGER NOT NULL
   );`,

  // 2: projects + tasks
  `CREATE TABLE projects (
     id         INTEGER PRIMARY KEY,
     client_id  INTEGER NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
     name       TEXT    NOT NULL,
     color      TEXT    NOT NULL,
     created_at INTEGER NOT NULL,
     updated_at INTEGER NOT NULL
   );
   CREATE INDEX projects_client ON projects(client_id);
   CREATE TABLE tasks (
     id         INTEGER PRIMARY KEY,
     project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
     name       TEXT    NOT NULL,
     created_at INTEGER NOT NULL,
     updated_at INTEGER NOT NULL
   );
   CREATE INDEX tasks_project ON tasks(project_id);`,

  // 3: time entries; at most one running entry (ended_at IS NULL)
  `CREATE TABLE time_entries (
     id         INTEGER PRIMARY KEY,
     task_id    INTEGER NOT NULL REFERENCES tasks(id) ON DELETE RESTRICT,
     started_at INTEGER NOT NULL,
     ended_at   INTEGER,
     notes      TEXT    NOT NULL DEFAULT '',
     tags       TEXT    NOT NULL DEFAULT '[]',
     created_at INTEGER NOT NULL,
     updated_at INTEGER NOT NULL,
     CHECK (ended_at IS NULL OR ended_at >= started_at)
   );
   CREATE INDEX time_entries_task ON time_entries(task_id);
   CREATE INDEX time_entries_started ON time_entries(started_at);
   CREATE UNIQUE INDEX time_entries_one_running
     ON time_entries((ended_at IS NULL)) WHERE ended_at IS NULL;`,
];

export function migrate(db: Database): number {
  const current = db.pragma('user_version', { simple: true }) as number;
  const apply = db.transaction(() => {
    for (let v = current; v < migrations.length; v++) {
      db.exec(migrations[v]!);
      db.pragma(`user_version = ${v + 1}`);
    }
  });
  apply();
  return migrations.length;
}
