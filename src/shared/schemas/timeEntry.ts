import { z } from 'zod';
import { auditFields, IdSchema, TimestampSchema } from './common';

export const TagSchema = z.string().trim().min(1).max(40).describe('Tag label');
export const TagsSchema = z
  .array(TagSchema)
  .max(20)
  .transform((tags) => [...new Set(tags)])
  .describe('Tags (duplicates removed)');
export const NotesSchema = z.string().max(2000).describe('What was worked on');

export const TimeEntrySchema = z.object({
  id: IdSchema,
  taskId: IdSchema.describe('Task this time was spent on'),
  startedAt: TimestampSchema,
  endedAt: TimestampSchema.nullable().describe('null while the timer is running'),
  notes: z.string(),
  tags: z.array(z.string()),
  ...auditFields,
});
export type TimeEntry = z.infer<typeof TimeEntrySchema>;

export const TimeEntryListInputSchema = z.object({
  from: TimestampSchema.optional().describe('Entries overlapping on or after this instant'),
  to: TimestampSchema.optional().describe('Entries overlapping before this instant'),
  clientId: IdSchema.optional(),
  projectId: IdSchema.optional(),
  taskId: IdSchema.optional(),
  tag: TagSchema.optional().describe('Only entries carrying this tag'),
  limit: z.number().int().min(1).max(5000).default(1000),
});
export type TimeEntryListInput = z.input<typeof TimeEntryListInputSchema>;

/** Manual (completed) entry. Running entries are only created by `timer.start`. */
export const TimeEntryCreateSchema = z.object({
  taskId: IdSchema,
  startedAt: TimestampSchema,
  endedAt: TimestampSchema,
  notes: NotesSchema.default(''),
  tags: TagsSchema.default([]),
});
export type TimeEntryCreate = z.input<typeof TimeEntryCreateSchema>;

export const TimeEntryUpdateSchema = z.object({
  id: IdSchema,
  taskId: IdSchema.optional(),
  startedAt: TimestampSchema.optional(),
  endedAt: TimestampSchema.optional().describe('Not allowed on the running entry; use timer.stop'),
  notes: NotesSchema.optional(),
  tags: TagsSchema.optional(),
});
export type TimeEntryUpdate = z.input<typeof TimeEntryUpdateSchema>;
