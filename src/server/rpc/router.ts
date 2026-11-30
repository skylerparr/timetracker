import type { FastifyError, FastifyInstance, FastifyReply } from 'fastify';
import { errorStatus, RpcError, toIssues } from '@shared/errors';
import { isMethodName, methods, RPC_PREFIX } from '@shared/rpc';
import type { AnyHandler, HandlerContext, Handlers } from './registry';

export interface RpcRouterOptions {
  handlers: Handlers;
  context: HandlerContext;
}

function send(reply: FastifyReply, error: RpcError) {
  return reply.status(errorStatus[error.code]).send(error.toBody());
}

/** Maps any thrown value to the uniform `{ error: { code, message, details? } }` body. */
export function toRpcError(err: unknown): RpcError | null {
  if (err instanceof RpcError) return err;
  const fe = err as Partial<FastifyError>;
  if (typeof fe.statusCode === 'number' && fe.statusCode >= 400 && fe.statusCode < 500) {
    return new RpcError('BAD_REQUEST', fe.message ?? 'Bad request', fe.code ? { fastifyCode: fe.code } : undefined);
  }
  return null;
}

/**
 * Registers `POST /rpc/:method`. Every call is validated against the shared
 * contract on the way in and on the way out.
 */
export async function rpcRouter(app: FastifyInstance, opts: RpcRouterOptions): Promise<void> {
  const { handlers, context } = opts;

  app.setErrorHandler((err, req, reply) => {
    const known = toRpcError(err);
    if (known) return send(reply, known);
    req.log.error({ err }, 'unhandled RPC error');
    return send(reply, new RpcError('INTERNAL', 'Internal server error'));
  });

  app.setNotFoundHandler((req, reply) =>
    send(
      reply,
      new RpcError('METHOD_NOT_FOUND', `Use POST ${RPC_PREFIX}/<namespace>.<method>`, {
        method: req.method,
        url: req.url,
      }),
    ),
  );

  app.post<{ Params: { method: string } }>('/:method', async (req) => {
    const name = req.params.method;
    if (!isMethodName(name)) {
      throw new RpcError('METHOD_NOT_FOUND', `Unknown method "${name}"`, { method: name });
    }
    const contract = methods[name];

    const input = contract.input.safeParse(req.body ?? {});
    if (!input.success) {
      throw new RpcError('VALIDATION_ERROR', 'Invalid input', { issues: toIssues(input.error) });
    }

    const handler = handlers[name] as AnyHandler;
    const raw = await handler(input.data, context);

    const output = contract.output.safeParse(raw);
    if (!output.success) {
      req.log.error({ method: name, issues: toIssues(output.error) }, 'handler returned invalid output');
      throw new RpcError('INTERNAL', 'Internal server error');
    }
    return { result: output.data };
  });
}
