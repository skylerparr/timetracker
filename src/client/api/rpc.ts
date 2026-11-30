import { RpcError, RpcErrorBodySchema } from '@shared/errors';
import { RPC_PREFIX, type MethodInput, type MethodName, type MethodOutput } from '@shared/rpc';

/**
 * Typed RPC client. The method name selects input and output types from the
 * shared contract, so the compiler catches mismatches with the server.
 */
export async function call<N extends MethodName>(name: N, input: MethodInput<N>): Promise<MethodOutput<N>> {
  let res: Response;
  try {
    res = await fetch(`${RPC_PREFIX}/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input ?? {}),
    });
  } catch {
    throw new RpcError('INTERNAL', 'Cannot reach the server. Check that it is running.');
  }

  const body: unknown = await res.json().catch(() => null);
  if (res.ok && body && typeof body === 'object' && 'result' in body) {
    return (body as { result: MethodOutput<N> }).result;
  }
  const parsed = RpcErrorBodySchema.safeParse(body);
  if (parsed.success) {
    const { code, message, details } = parsed.data.error;
    throw new RpcError(code, message, details);
  }
  throw new RpcError('INTERNAL', `Unexpected response (HTTP ${res.status})`);
}

export const rpc = { call };
