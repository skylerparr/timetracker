import { errorDescriptions, ErrorCodeSchema, errorStatus } from '@shared/errors';
import { methodNames, methods, namespaces, RPC_PREFIX, type MethodName } from '@shared/rpc';
import { exClient, exNow, exRunning } from '@shared/rpc/examples';
import { channelDescriptions, CHANNELS } from '@shared/ws';
import { config } from '../config';
import { API_TITLE, conventions, websocketGuide } from './conventions';
import { componentSchemas, toJson } from './jsonSchema';
import { anchor, fieldTable, jsonBlock } from './markdownSchema';
import { errorsOf, namespaceOf } from './openapi';

const base = `http://localhost:${config.port}`;
const code = (s: string) => `\`${s}\``;

function curl(name: MethodName, input: unknown): string {
  const body = JSON.stringify(input).replaceAll("'", "'\\''");
  return [
    '```bash',
    `curl -s -X POST ${base}${RPC_PREFIX}/${name} \\`,
    `  -H 'Content-Type: application/json' \\`,
    `  -d '${body}'`,
    '```',
  ].join('\n');
}

function methodSection(name: MethodName): string {
  const m = methods[name];
  const meta = [
    `**Endpoint:** ${code(`POST ${RPC_PREFIX}/${name}`)}`,
    `**Emits:** ${m.emits.length ? m.emits.map(code).join(', ') : '_nothing (read-only)_'}`,
    `**Errors:** ${errorsOf(name).map(code).join(', ')}`,
  ].join('  \n');
  return [
    `#### ${code(name)}`,
    `**${m.summary}.** ${m.description ?? ''}`.trim(),
    meta,
    '**Input**',
    fieldTable(toJson(m.input, 'input')),
    '**Output** (the `result` property)',
    fieldTable(toJson(m.output, 'output')),
    '**Example request**',
    curl(name, m.example.input),
    '**Example response**',
    jsonBlock({ result: m.example.output }),
  ].join('\n\n');
}

function toc(): string {
  const lines = ['- [Conventions](#conventions)', '- [Error codes](#error-codes)', '- [Methods](#methods)'];
  for (const ns of Object.keys(namespaces)) {
    lines.push(`  - [${ns}](#${anchor(ns)})`);
    for (const name of methodNames.filter((n) => namespaceOf(n) === ns)) {
      lines.push(`    - [${name}](#${anchor(name)})`);
    }
  }
  lines.push('- [Data types](#data-types)', '- [WebSocket](#websocket)');
  return lines.join('\n');
}

function errorSection(): string {
  const rows = ErrorCodeSchema.options.map(
    (c) => `| ${code(c)} | ${errorStatus[c]} | ${errorDescriptions[c]} |`,
  );
  return [
    '## Error codes',
    'Every error response has this body:',
    jsonBlock({ error: { code: 'NOT_FOUND', message: 'Client 99 not found', details: { entity: 'Client', id: 99 } } }),
    '| Code | HTTP | Meaning |\n| --- | --- | --- |\n' + rows.join('\n'),
    'A validation error lists every problem:',
    jsonBlock({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input',
        details: { issues: [{ path: ['name'], message: 'Required', code: 'too_small' }] },
      },
    }),
  ].join('\n\n');
}

function dataTypesSection(): string {
  const parts = ['## Data types'];
  for (const [name, schema] of Object.entries(componentSchemas())) {
    parts.push(`### ${name}`, fieldTable(schema));
  }
  return parts.join('\n\n');
}

function websocketSection(): string {
  const channels = CHANNELS.map((c) => `| ${code(c)} | ${channelDescriptions[c]} |`).join('\n');
  const clientMsgs = [
    '| Message | Purpose |',
    '| --- | --- |',
    '| `{ "type": "subscribe", "channels": Channel[] }` | Start receiving events for the channels |',
    '| `{ "type": "unsubscribe", "channels": Channel[] }` | Stop receiving events for the channels |',
    '| `{ "type": "ping" }` | Application-level keep-alive |',
  ].join('\n');
  const serverMsgs = [
    '| Message | When |',
    '| --- | --- |',
    '| `{ "type": "hello", "serverNow", "channels" }` | Right after connecting; lists available channels |',
    '| `{ "type": "subscribed", "channels" }` | After each subscribe/unsubscribe; the full current set |',
    '| `{ "type": "event", "channel", "op", "data" }` | A change committed on the server |',
    '| `{ "type": "pong", "serverNow" }` | Reply to `ping` |',
    '| `{ "type": "error", "error": { "code", "message" } }` | The last frame was invalid |',
  ].join('\n');
  return [
    '## WebSocket',
    websocketGuide,
    '### Client → server',
    clientMsgs,
    '### Server → client',
    serverMsgs,
    '`op` is one of `"created"`, `"updated"`, `"deleted"`.',
    '### Channels',
    '| Channel | Payload |\n| --- | --- |\n' + channels,
    '### Example frames',
    jsonBlock({ type: 'subscribe', channels: ['clients', 'timer'] }),
    jsonBlock({ type: 'event', channel: 'clients', op: 'created', data: exClient }),
    jsonBlock({ type: 'event', channel: 'timer', op: 'updated', data: { running: exRunning, serverNow: exNow } }),
  ].join('\n\n');
}

/** Renders the complete API.md. Deterministic so it can be checked in tests. */
export function renderMarkdown(): string {
  const methodParts = ['## Methods'];
  for (const [ns, description] of Object.entries(namespaces)) {
    methodParts.push(`### ${ns}`, description);
    for (const name of methodNames.filter((n) => namespaceOf(n) === ns)) methodParts.push(methodSection(name));
  }
  return [
    `# ${API_TITLE}`,
    '> Generated by `npm run docs` from the shared Zod contract (`src/shared/rpc`). Do not edit by hand.',
    `Interactive docs: ${base}/docs · OpenAPI 3.1: ${base}/docs/openapi.json`,
    '## Contents',
    toc(),
    conventions,
    errorSection(),
    ...methodParts,
    dataTypesSection(),
    websocketSection(),
  ].join('\n\n') + '\n';
}
