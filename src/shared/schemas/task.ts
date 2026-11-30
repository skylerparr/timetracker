import { z } from 'zod';
import { auditFields, IdSchema, NameSchema } from './common';

export const TaskSchema = z.object({
  id: IdSchema,
  projectId: IdSchema.describe('Owning project'),
  name: NameSchema.describe('Task name'),
  ...auditFields,
});
export type Task = z.infer<typeof TaskSchema>;

export const TaskCreateSchema = z.object({
  projectId: IdSchema.describe('Owning project'),
  name: NameSchema.describe('Task name'),
});
export type TaskCreate = z.input<typeof TaskCreateSchema>;

export const TaskUpdateSchema = z.object({
  id: IdSchema,
  projectId: IdSchema.optional().describe('Move the task to another project'),
  name: NameSchema.optional(),
});
export type TaskUpdate = z.input<typeof TaskUpdateSchema>;

export const TaskListInputSchema = z.object({
  projectId: IdSchema.optional().describe('Only tasks of this project'),
});
export type TaskListInput = z.input<typeof TaskListInputSchema>;
