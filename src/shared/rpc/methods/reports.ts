import {
  DayReportSchema,
  ProjectReportSchema,
  ReportByDayInputSchema,
  ReportByProjectInputSchema,
} from '../../schemas';
import { defineMethod } from '../contract';
import { exNow } from '../examples';

const range = { from: '2026-01-12T00:00:00.000Z', to: '2026-01-19T00:00:00.000Z' };
const rangeNote =
  'Only the part of each entry inside `[from, to)` is counted. Running entries count up to `serverNow`.';

export const reportMethods = {
  'reports.byProject': defineMethod({
    summary: 'Totals per project',
    description: `Tracked time per project, highest first. Projects with no time are omitted. ${rangeNote}`,
    input: ReportByProjectInputSchema,
    output: ProjectReportSchema,
    errors: [],
    emits: [],
    example: {
      input: range,
      output: {
        ...range,
        serverNow: exNow,
        totalMs: 5_400_000,
        rows: [
          {
            projectId: 3,
            projectName: 'Website redesign',
            color: '#3b82f6',
            clientId: 1,
            clientName: 'Acme Corp',
            totalMs: 5_400_000,
            entryCount: 1,
          },
        ],
      },
    },
  }),

  'reports.byDay': defineMethod({
    summary: 'Totals per day',
    description:
      `Tracked time per local calendar day, oldest first. Days with no time are omitted. ${rangeNote} ` +
      'An entry is attributed to the day its (clipped) start falls on in the given UTC offset.',
    input: ReportByDayInputSchema,
    output: DayReportSchema,
    errors: [],
    emits: [],
    example: {
      input: { ...range, utcOffsetMinutes: 60 },
      output: {
        ...range,
        serverNow: exNow,
        totalMs: 5_400_000,
        rows: [{ date: '2026-01-12', totalMs: 5_400_000, entryCount: 1 }],
      },
    },
  }),
};
