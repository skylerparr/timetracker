import { refPrefix, type JsonSchema } from './jsonSchema';

/** Renders JSON Schema fragments as Markdown type labels and field tables. */

const esc = (s: string) => s.replaceAll('|', '\\|').replaceAll('\n', ' ');
export const anchor = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, '')
    .replaceAll(' ', '-');

export function refName(schema: JsonSchema): string | null {
  const ref = schema.$ref;
  return typeof ref === 'string' && ref.startsWith(refPrefix) ? ref.slice(refPrefix.length) : null;
}

export function typeLabel(schema: JsonSchema): string {
  const ref = refName(schema);
  if (ref) return `[${ref}](#${anchor(ref)})`;
  const anyOf = (schema.anyOf ?? schema.oneOf) as JsonSchema[] | undefined;
  if (anyOf) return anyOf.map(typeLabel).join(' \\| ');
  if (schema.const !== undefined) return `\`${JSON.stringify(schema.const)}\``;
  if (Array.isArray(schema.enum)) return schema.enum.map((v) => `\`${JSON.stringify(v)}\``).join(' \\| ');
  switch (schema.type) {
    case 'array':
      return `${typeLabel((schema.items ?? {}) as JsonSchema)}[]`;
    case 'string':
      return schema.format === 'date-time' ? 'timestamp' : 'string';
    case undefined:
      return 'any';
    default:
      return String(schema.type);
  }
}

function constraints(schema: JsonSchema): string[] {
  const out: string[] = [];
  const add = (key: string, label: string) => {
    if (schema[key] !== undefined) out.push(`${label} ${JSON.stringify(schema[key])}`);
  };
  add('minLength', 'min length');
  add('maxLength', 'max length');
  add('minimum', 'min');
  if (schema.exclusiveMinimum !== undefined) out.push(`> ${JSON.stringify(schema.exclusiveMinimum)}`);
  if (schema.maximum !== undefined && schema.maximum !== Number.MAX_SAFE_INTEGER) add('maximum', 'max');
  add('minItems', 'min items');
  add('maxItems', 'max items');
  if (schema.pattern && schema.format !== 'date-time') out.push(`pattern \`${String(schema.pattern)}\``);
  return out;
}

function describe(schema: JsonSchema): string {
  const parts: string[] = [];
  if (typeof schema.description === 'string') parts.push(schema.description);
  if (schema.default !== undefined) parts.push(`Default: \`${JSON.stringify(schema.default)}\`.`);
  const c = constraints(schema);
  if (c.length) parts.push(`(${c.join(', ')})`);
  return esc(parts.join(' '));
}

/** A table for object schemas, or a one-line summary for anything else. */
export function fieldTable(schema: JsonSchema): string {
  const ref = refName(schema);
  if (ref) return `Type: ${typeLabel(schema)}`;
  if (schema.type === 'array') {
    const items = (schema.items ?? {}) as JsonSchema;
    const inner = items.type === 'object' ? `\n\nEach item:\n\n${fieldTable(items)}` : '';
    return `Type: ${typeLabel(schema)}${inner}`;
  }
  const props = schema.properties as Record<string, JsonSchema> | undefined;
  if (schema.type !== 'object' || !props) return `Type: ${typeLabel(schema)}`;
  const keys = Object.keys(props);
  if (keys.length === 0) return '_No parameters. Send `{}`._';
  const required = new Set((schema.required as string[] | undefined) ?? []);
  const rows = keys.map((key) => {
    const p = props[key]!;
    return `| \`${key}\` | ${typeLabel(p)} | ${required.has(key) ? 'yes' : 'no'} | ${describe(p)} |`;
  });
  return ['| Field | Type | Required | Description |', '| --- | --- | --- | --- |', ...rows].join('\n');
}

export const jsonBlock = (value: unknown) => `\`\`\`json\n${JSON.stringify(value, null, 2)}\n\`\`\``;
