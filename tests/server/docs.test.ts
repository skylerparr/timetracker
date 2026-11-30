import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { methodNames } from '@shared/rpc';
import { CHANNELS } from '@shared/ws';
import { API_MD_PATH } from '@server/docs/generate';
import { renderMarkdown } from '@server/docs/markdown';
import { buildOpenApi } from '@server/docs/openapi';
import { createTestApp } from './helpers';

type Doc = {
  paths: Record<string, { post: Record<string, any> }>;
  components: { schemas: Record<string, unknown> };
};

describe('API documentation', () => {
  const doc = buildOpenApi() as unknown as Doc;

  it('documents every registered method as a POST operation', () => {
    expect(Object.keys(doc.paths).sort()).toEqual(methodNames.map((n) => `/rpc/${n}`).sort());
    for (const name of methodNames) {
      const op = doc.paths[`/rpc/${name}`]!.post;
      expect(op.summary).toBeTruthy();
      expect(op.requestBody.content['application/json'].example).toBeDefined();
      expect(op.responses['200'].content['application/json'].example).toBeDefined();
      expect(op.responses['500']).toBeDefined();
    }
  });

  it('only references components that exist', () => {
    const refs = [...JSON.stringify(doc).matchAll(/"#\/components\/schemas\/([A-Za-z]+)"/g)].map((m) => m[1]!);
    for (const ref of new Set(refs)) expect(doc.components.schemas).toHaveProperty(ref);
  });

  it('serves the spec and the UI', async () => {
    const t = await createTestApp();
    const json = await t.app.inject({ method: 'GET', url: '/docs/openapi.json' });
    expect(json.statusCode).toBe(200);
    expect(json.json().openapi).toBe('3.1.0');
    const ui = await t.app.inject({ method: 'GET', url: '/docs/' });
    expect(ui.statusCode).toBe(200);
    expect(ui.headers['content-type']).toContain('text/html');
    await t.close();
  });

  it('API.md mentions every method and channel', () => {
    const md = renderMarkdown();
    for (const name of methodNames) expect(md).toContain(`#### \`${name}\``);
    for (const channel of CHANNELS) expect(md).toContain(`\`${channel}\``);
  });

  it('API.md is up to date (run `npm run docs`)', () => {
    expect(readFileSync(API_MD_PATH, 'utf8')).toBe(renderMarkdown());
  });
});
