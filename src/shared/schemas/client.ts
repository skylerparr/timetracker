import { z } from 'zod';
import { auditFields, IdSchema, NameSchema } from './common';

export const ClientSchema = z.object({
  id: IdSchema,
  name: NameSchema.describe('Client name'),
  notes: z.string().describe('Free-form notes'),
  ...auditFields,
});
export type Client = z.infer<typeof ClientSchema>;

export const ClientCreateSchema = z.object({
  name: NameSchema.describe('Client name'),
  notes: z.string().max(2000).default('').describe('Free-form notes'),
});
export type ClientCreate = z.input<typeof ClientCreateSchema>;

export const ClientUpdateSchema = z.object({
  id: IdSchema,
  name: NameSchema.optional(),
  notes: z.string().max(2000).optional(),
});
export type ClientUpdate = z.input<typeof ClientUpdateSchema>;
