import type { z } from 'zod';
import type { MethodName, MethodParsedInput, Methods } from '@shared/rpc';
import type { Services } from '../services';

export interface HandlerContext {
  services: Services;
  version: string;
  clock: () => number;
}

export type Handler<N extends MethodName> = (
  input: MethodParsedInput<N>,
  ctx: HandlerContext,
) => z.input<Methods[N]['output']> | Promise<z.input<Methods[N]['output']>>;

/** One handler per contract method. A missing handler is a compile error. */
export type Handlers = { [N in MethodName]: Handler<N> };

/** Loosely typed view used by the router after the name has been checked. */
export type AnyHandler = (input: unknown, ctx: HandlerContext) => unknown;
