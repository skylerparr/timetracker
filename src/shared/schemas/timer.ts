import { z } from 'zod';
import { IdSchema, TimestampSchema } from './common';
import { NotesSchema, TagsSchema, TimeEntrySchema } from './timeEntry';

export const TimerStateSchema = z.object({
  running: TimeEntrySchema.nullable().describe('The running entry, or null when idle'),
  serverNow: TimestampSchema.describe('Server clock when this state was produced'),
});
export type TimerState = z.infer<typeof TimerStateSchema>;

export const TimerStartSchema = z.object({
  taskId: IdSchema.describe('Task to track'),
  notes: NotesSchema.default(''),
  tags: TagsSchema.default([]),
});
export type TimerStart = z.input<typeof TimerStartSchema>;

export const TimerStartResultSchema = z.object({
  started: TimeEntrySchema.describe('The new running entry'),
  stopped: TimeEntrySchema.nullable().describe('The entry that was running before, now stopped'),
});
export type TimerStartResult = z.infer<typeof TimerStartResultSchema>;

export const TimerStopResultSchema = z.object({
  stopped: TimeEntrySchema.nullable().describe('The entry that was stopped, or null if none was running'),
});
export type TimerStopResult = z.infer<typeof TimerStopResultSchema>;
