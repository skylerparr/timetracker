import { z } from 'zod';

/** Every error code the API can return. */
export const ErrorCodeSchema = z.enum([
  'BAD_REQUEST',
  'VALIDATION_ERROR',
  'NOT_FOUND',
  'CONFLICT',
  'METHOD_NOT_FOUND',
  'INTERNAL',
]);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

/** HTTP status used for each error code. */
export const errorStatus: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  VALIDATION_ERROR: 422,
  NOT_FOUND: 404,
  CONFLICT: 409,
  METHOD_NOT_FOUND: 404,
  INTERNAL: 500,
};

/** Human readable explanation of each code (used in generated docs). */
export const errorDescriptions: Record<ErrorCode, string> = {
  BAD_REQUEST: 'The request body is not valid JSON, or the operation is not allowed in the current state.',
  VALIDATION_ERROR: 'The input failed schema validation. `details.issues` lists each problem with its path.',
  NOT_FOUND: 'A referenced record does not exist. `details` names the entity and id.',
  CONFLICT: 'The operation conflicts with existing data, e.g. deleting a record that still has children.',
  METHOD_NOT_FOUND: 'No RPC method is registered under that name.',
  INTERNAL: 'An unexpected server error. The message is generic; details are written to the server log.',
};

export const ValidationIssueSchema = z.object({
  path: z.array(z.union([z.string(), z.number()])),
  message: z.string(),
  code: z.string(),
});
export type ValidationIssue = z.infer<typeof ValidationIssueSchema>;

export const RpcErrorBodySchema = z.object({
  error: z.object({
    code: ErrorCodeSchema,
    message: z.string(),
    details: z.unknown().optional(),
  }),
});
export type RpcErrorBody = z.infer<typeof RpcErrorBodySchema>;

/** Error thrown by server handlers and re-thrown by the typed client. */
export class RpcError extends Error {
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'RpcError';
    this.code = code;
    this.details = details;
  }

  toBody(): RpcErrorBody {
    const error: RpcErrorBody['error'] = { code: this.code, message: this.message };
    if (this.details !== undefined) error.details = this.details;
    return { error };
  }

  /** Validation issues carried in `details`, if any. */
  get issues(): ValidationIssue[] {
    const parsed = z.object({ issues: z.array(ValidationIssueSchema) }).safeParse(this.details);
    return parsed.success ? parsed.data.issues : [];
  }
}

export function toIssues(error: z.ZodError): ValidationIssue[] {
  return error.issues.map((i) => ({
    path: i.path.map((p) => (typeof p === 'symbol' ? String(p) : p)),
    message: i.message,
    code: i.code,
  }));
}
