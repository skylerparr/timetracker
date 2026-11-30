import type { z } from 'zod';
import type { ErrorCode } from '../errors';
import type { Channel } from '../ws';

/** URL prefix for all RPC calls: `POST /rpc/<namespace>.<method>`. */
export const RPC_PREFIX = '/rpc';

/**
 * Transport-independent description of one RPC method. Shared by the server
 * (routing + validation), the client (typed calls) and the docs generator.
 */
export interface MethodContract<I extends z.ZodType = z.ZodType, O extends z.ZodType = z.ZodType> {
  summary: string;
  description?: string;
  input: I;
  output: O;
  /** Error codes this method can return besides BAD_REQUEST/VALIDATION_ERROR/INTERNAL. */
  errors: readonly ErrorCode[];
  /** Channels that receive events when the call succeeds. */
  emits: readonly Channel[];
  example: { input: z.input<I>; output: z.input<O> };
}

export function defineMethod<I extends z.ZodType, O extends z.ZodType>(
  contract: MethodContract<I, O>,
): MethodContract<I, O> {
  return contract;
}

/** Successful response envelope. Errors use `RpcErrorBody`. */
export interface RpcSuccessBody<T> {
  result: T;
}
