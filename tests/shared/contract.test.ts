import { describe, expect, it } from 'vitest';
import { methodNames, methods } from '@shared/rpc';
import { handlers } from '@server/rpc/handlers';

describe('RPC contract', () => {
  it('names every method <namespace>.<method>', () => {
    for (const name of methodNames) expect(name).toMatch(/^[a-z][A-Za-z]*\.[a-z][A-Za-z]*$/);
  });

  it('has a handler for every method and no extra handlers', () => {
    expect(Object.keys(handlers).sort()).toEqual([...methodNames].sort());
  });

  it.each(methodNames)('%s examples satisfy its schemas', (name) => {
    const m = methods[name];
    expect(m.summary.length).toBeGreaterThan(0);
    const input = m.input.safeParse(m.example.input);
    expect(input.success, JSON.stringify(input.error?.issues)).toBe(true);
    const output = m.output.safeParse(m.example.output);
    expect(output.success, JSON.stringify(output.error?.issues)).toBe(true);
  });
});
