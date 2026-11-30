import { z } from 'zod';
import { auditFields, ColorSchema, IdSchema, NameSchema } from './common';

export const ProjectSchema = z.object({
  id: IdSchema,
  clientId: IdSchema.describe('Owning client'),
  name: NameSchema.describe('Project name'),
  color: ColorSchema,
  ...auditFields,
});
export type Project = z.infer<typeof ProjectSchema>;

export const ProjectCreateSchema = z.object({
  clientId: IdSchema.describe('Owning client'),
  name: NameSchema.describe('Project name'),
  color: ColorSchema.default('#3b82f6'),
});
export type ProjectCreate = z.input<typeof ProjectCreateSchema>;

export const ProjectUpdateSchema = z.object({
  id: IdSchema,
  clientId: IdSchema.optional().describe('Move the project to another client'),
  name: NameSchema.optional(),
  color: ColorSchema.optional(),
});
export type ProjectUpdate = z.input<typeof ProjectUpdateSchema>;

export const ProjectListInputSchema = z.object({
  clientId: IdSchema.optional().describe('Only projects of this client'),
});
export type ProjectListInput = z.input<typeof ProjectListInputSchema>;
