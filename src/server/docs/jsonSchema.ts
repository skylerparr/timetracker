import { z } from 'zod';
import { RpcErrorBodySchema } from '@shared/errors';
import * as S from '@shared/schemas';

export type JsonSchema = Record<string, unknown>;

/** Named schemas published under `components.schemas` (OpenAPI) / "Data types" (Markdown). */
export const namedSchemas: Record<string, z.ZodType> = {
  Client: S.ClientSchema,
  Project: S.ProjectSchema,
  Task: S.TaskSchema,
  TimeEntry: S.TimeEntrySchema,
  TimerState: S.TimerStateSchema,
  DeleteResult: S.DeleteResultSchema,
  ProjectReportRow: S.ProjectReportRowSchema,
  DayReportRow: S.DayReportRowSchema,
  RpcError: RpcErrorBodySchema,
};

export const refPrefix = '#/components/schemas/';

const idOf = new Map<unknown, string>(Object.entries(namedSchemas).map(([id, s]) => [s, id]));

/** Finds the component name of a schema, following `.describe()`/`.meta()` clones to their parent. */
function nameOf(schema: z.ZodType): string | undefined {
  let current: unknown = schema;
  while (current) {
    const id = idOf.get(current);
    if (id) return id;
    current = (current as { _zod?: { parent?: unknown } })._zod?.parent;
  }
  return undefined;
}

function convert(root: z.ZodType, io: 'input' | 'output'): JsonSchema {
  const json = z.toJSONSchema(root, {
    target: 'draft-2020-12',
    io,
    unrepresentable: 'any',
    override: (ctx) => {
      const s = ctx.jsonSchema as JsonSchema;
      // Drop noise: zod's long ISO regex and the implicit MAX_SAFE_INTEGER bound.
      if (s.format === 'date-time') delete s.pattern;
      if (s.maximum === Number.MAX_SAFE_INTEGER) delete s.maximum;
      // Replace nested named schemas with a reference to the component.
      const node = ctx.zodSchema as unknown as z.ZodType;
      const id = node === root ? undefined : nameOf(node);
      if (id) {
        const description = s.description;
        for (const key of Object.keys(s)) delete s[key];
        s.$ref = `${refPrefix}${id}`;
        if (description) s.description = description;
      }
    },
  }) as JsonSchema;
  delete json.$schema;
  return json;
}

/** JSON Schema (2020-12, OpenAPI 3.1 compatible) for a request or response. */
export function toJson(schema: z.ZodType, io: 'input' | 'output'): JsonSchema {
  const id = idOf.get(schema);
  return id ? { $ref: `${refPrefix}${id}` } : convert(schema, io);
}

/** Every named schema, expanded except for references to each other. */
export function componentSchemas(): Record<string, JsonSchema> {
  return Object.fromEntries(Object.entries(namedSchemas).map(([id, s]) => [id, convert(s, 'output')]));
}
