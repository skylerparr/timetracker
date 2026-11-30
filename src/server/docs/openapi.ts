import { errorDescriptions, errorStatus, type ErrorCode } from '@shared/errors';
import { methodNames, methods, namespaces, RPC_PREFIX, type MethodName } from '@shared/rpc';
import { channelDescriptions, CHANNELS } from '@shared/ws';
import { config } from '../config';
import { API_TITLE, conventions } from './conventions';
import { componentSchemas, refPrefix, toJson, type JsonSchema } from './jsonSchema';

/** Codes any method can return in addition to its declared ones. */
export const COMMON_ERRORS: readonly ErrorCode[] = ['BAD_REQUEST', 'VALIDATION_ERROR', 'INTERNAL'];

export const namespaceOf = (name: MethodName) => name.split('.')[0]!;

export function errorsOf(name: MethodName): ErrorCode[] {
  const declared = methods[name].errors as readonly ErrorCode[];
  return [...new Set([...declared, ...COMMON_ERRORS])];
}

function errorResponses(name: MethodName): Record<string, JsonSchema> {
  const byStatus = new Map<number, ErrorCode[]>();
  for (const code of errorsOf(name)) {
    const status = errorStatus[code];
    byStatus.set(status, [...(byStatus.get(status) ?? []), code]);
  }
  const out: Record<string, JsonSchema> = {};
  for (const [status, codes] of [...byStatus].sort(([a], [b]) => a - b)) {
    out[String(status)] = {
      description: codes.map((c) => `\`${c}\`: ${errorDescriptions[c]}`).join('\n\n'),
      content: {
        'application/json': {
          schema: { $ref: `${refPrefix}RpcError` },
          example: { error: { code: codes[0], message: `Example ${codes[0]} error` } },
        },
      },
    };
  }
  return out;
}

function operation(name: MethodName): JsonSchema {
  const m = methods[name];
  const emits = m.emits.length ? `\n\n**Emits:** ${m.emits.map((c) => `\`${c}\``).join(', ')}` : '';
  return {
    operationId: name.replace('.', '_'),
    tags: [namespaceOf(name)],
    summary: m.summary,
    description: `${m.description ?? m.summary}${emits}`,
    'x-rpc-method': name,
    'x-emits': m.emits,
    requestBody: {
      required: true,
      content: { 'application/json': { schema: toJson(m.input, 'input'), example: m.example.input } },
    },
    responses: {
      '200': {
        description: 'Success',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['result'],
              properties: { result: toJson(m.output, 'output') },
            },
            example: { result: m.example.output },
          },
        },
      },
      ...errorResponses(name),
    },
  };
}

const channelTable = CHANNELS.map((c) => `| \`${c}\` | ${channelDescriptions[c]} |`).join('\n');

export function buildOpenApi(): JsonSchema {
  const paths: Record<string, JsonSchema> = {};
  for (const name of methodNames) paths[`${RPC_PREFIX}/${name}`] = { post: operation(name) };

  return {
    openapi: '3.1.0',
    info: {
      title: API_TITLE,
      version: config.version,
      description:
        `${conventions}\n\n## WebSocket channels\n\nSee \`API.md\` for the full protocol.\n\n` +
        `| Channel | Payload |\n| --- | --- |\n${channelTable}`,
    },
    servers: [{ url: `http://localhost:${config.port}`, description: 'Local server' }],
    tags: Object.entries(namespaces).map(([name, description]) => ({ name, description })),
    paths,
    components: { schemas: componentSchemas() },
  };
}
