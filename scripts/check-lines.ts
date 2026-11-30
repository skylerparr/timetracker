import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Fails when any hand-written source file exceeds MAX_LINES. */
const MAX_LINES = 250;
const root = fileURLToPath(new URL('..', import.meta.url));
const dirs = ['src', 'tests', 'scripts'];
const rootFiles = ['vite.config.ts', 'vitest.config.ts'];
const extensions = /\.(ts|tsx|css|html)$/;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : extensions.test(name) ? [path] : [];
  });
}

const files = [...dirs.flatMap((d) => walk(join(root, d))), ...rootFiles.map((f) => join(root, f))];
const counts = files.map((file) => ({
  file: relative(root, file),
  lines: readFileSync(file, 'utf8').replace(/\n$/, '').split('\n').length,
}));
const tooLong = counts.filter((c) => c.lines > MAX_LINES);
const longest = [...counts].sort((a, b) => b.lines - a.lines)[0];

if (tooLong.length) {
  console.error(`Files over ${MAX_LINES} lines:`);
  for (const c of tooLong) console.error(`  ${c.file}: ${c.lines}`);
  process.exit(1);
}
console.log(`check:lines ok: ${counts.length} files, longest ${longest?.file} (${longest?.lines} lines)`);
