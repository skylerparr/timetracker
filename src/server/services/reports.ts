import type { MethodParsedInput } from '@shared/rpc';
import type { DayReport, DayReportRow, ProjectReport, ProjectReportRow } from '@shared/schemas';
import type { ServiceContext } from './context';
import { iso, ms } from './mappers';

/**
 * Entries clipped to [@from, @to). Running entries end at @now.
 * Each row exposes the clipped start `s`, clipped end `f` and owning project/client.
 */
const CLIPPED = `
  WITH clipped AS (
    SELECT e.id, t.project_id, p.client_id,
           MAX(e.started_at, @from) AS s,
           MIN(COALESCE(e.ended_at, @now), @to) AS f
    FROM time_entries e
    JOIN tasks t ON t.id = e.task_id
    JOIN projects p ON p.id = t.project_id
    WHERE e.started_at < @to
      AND COALESCE(e.ended_at, @now) > @from
      AND (@clientId IS NULL OR p.client_id = @clientId)
  )`;

const BY_PROJECT = `${CLIPPED}
  SELECT p.id AS projectId, p.name AS projectName, p.color AS color,
         c.id AS clientId, c.name AS clientName,
         SUM(MAX(x.f - x.s, 0)) AS totalMs, COUNT(*) AS entryCount
  FROM clipped x
  JOIN projects p ON p.id = x.project_id
  JOIN clients c ON c.id = x.client_id
  GROUP BY p.id
  ORDER BY totalMs DESC, p.name COLLATE NOCASE`;

const BY_DAY = `${CLIPPED}
  SELECT date((x.s + @offsetMs) / 1000, 'unixepoch') AS date,
         SUM(MAX(x.f - x.s, 0)) AS totalMs, COUNT(*) AS entryCount
  FROM clipped x
  GROUP BY date
  ORDER BY date`;

interface RangeInput {
  from: string;
  to: string;
  clientId?: number;
}

export function reportService(ctx: ServiceContext) {
  function params(input: RangeInput) {
    const now = ctx.clock();
    return { now, args: { from: ms(input.from), to: ms(input.to), now, clientId: input.clientId ?? null } };
  }

  function meta<T extends { totalMs: number }>(input: RangeInput, now: number, rows: T[]) {
    const totalMs = rows.reduce((sum, r) => sum + r.totalMs, 0);
    return { from: input.from, to: input.to, serverNow: iso(now), totalMs, rows };
  }

  return {
    byProject(input: MethodParsedInput<'reports.byProject'>): ProjectReport {
      const { now, args } = params(input);
      const rows = ctx.db.prepare(BY_PROJECT).all(args) as ProjectReportRow[];
      return meta(input, now, rows);
    },

    byDay(input: MethodParsedInput<'reports.byDay'>): DayReport {
      const { now, args } = params(input);
      const rows = ctx.db
        .prepare(BY_DAY)
        .all({ ...args, offsetMs: input.utcOffsetMinutes * 60_000 }) as DayReportRow[];
      return meta(input, now, rows);
    },
  };
}
