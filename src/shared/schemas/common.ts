import { z } from 'zod';

export const IdSchema = z.number().int().positive().describe('Numeric record id');
export const TimestampSchema = z.iso
  .datetime()
  .describe('ISO-8601 UTC timestamp, e.g. 2026-01-31T09:30:00.000Z');
export const ColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Must be a hex colour like #3b82f6')
  .describe('Hex colour, e.g. #3b82f6');
export const NameSchema = z.string().trim().min(1, 'Required').max(120, 'At most 120 characters');

export const EmptyInputSchema = z.object({}).describe('No parameters');

export const IdInputSchema = z.object({ id: IdSchema });
export type IdInput = z.infer<typeof IdInputSchema>;

export const DeleteInputSchema = z.object({
  id: IdSchema,
  cascade: z
    .boolean()
    .default(false)
    .describe('Also delete every child record. Without it, deleting a record with children fails with CONFLICT.'),
});
export type DeleteInput = z.input<typeof DeleteInputSchema>;

/** Ids of every record removed by a delete call (including cascaded children). */
export const DeleteResultSchema = z.object({
  clients: z.array(IdSchema),
  projects: z.array(IdSchema),
  tasks: z.array(IdSchema),
  timeEntries: z.array(IdSchema),
});
export type DeleteResult = z.infer<typeof DeleteResultSchema>;

export const auditFields = {
  createdAt: TimestampSchema,
  updatedAt: TimestampSchema,
};

export const emptyDeleteResult = (): DeleteResult => ({
  clients: [],
  projects: [],
  tasks: [],
  timeEntries: [],
});
