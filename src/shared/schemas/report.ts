import { z } from 'zod';
import { ColorSchema, IdSchema, TimestampSchema } from './common';

const RangeFields = {
  from: TimestampSchema.describe('Range start (inclusive)'),
  to: TimestampSchema.describe('Range end (exclusive)'),
  clientId: IdSchema.optional().describe('Only time for this client'),
};

export const ReportByProjectInputSchema = z.object(RangeFields);
export type ReportByProjectInput = z.input<typeof ReportByProjectInputSchema>;

export const ReportByDayInputSchema = z.object({
  ...RangeFields,
  utcOffsetMinutes: z
    .number()
    .int()
    .min(-840)
    .max(840)
    .default(0)
    .describe('Viewer timezone offset from UTC in minutes (e.g. 120 for UTC+2), used to bucket days'),
});
export type ReportByDayInput = z.input<typeof ReportByDayInputSchema>;

const ReportMeta = {
  from: TimestampSchema,
  to: TimestampSchema,
  serverNow: TimestampSchema.describe('Running entries are counted up to this instant'),
  totalMs: z.number().int().nonnegative().describe('Sum of all rows in milliseconds'),
};

export const ProjectReportRowSchema = z.object({
  projectId: IdSchema,
  projectName: z.string(),
  color: ColorSchema,
  clientId: IdSchema,
  clientName: z.string(),
  totalMs: z.number().int().nonnegative(),
  entryCount: z.number().int().nonnegative(),
});
export type ProjectReportRow = z.infer<typeof ProjectReportRowSchema>;

export const ProjectReportSchema = z.object({
  ...ReportMeta,
  rows: z.array(ProjectReportRowSchema),
});
export type ProjectReport = z.infer<typeof ProjectReportSchema>;

export const DayReportRowSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('Local calendar day (YYYY-MM-DD)'),
  totalMs: z.number().int().nonnegative(),
  entryCount: z.number().int().nonnegative(),
});
export type DayReportRow = z.infer<typeof DayReportRowSchema>;

export const DayReportSchema = z.object({
  ...ReportMeta,
  rows: z.array(DayReportRowSchema),
});
export type DayReport = z.infer<typeof DayReportSchema>;
