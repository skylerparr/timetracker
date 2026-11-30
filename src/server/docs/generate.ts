import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderMarkdown } from './markdown';

/** `npm run docs`: writes API.md at the repository root. */
export const API_MD_PATH = fileURLToPath(new URL('../../../API.md', import.meta.url));

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  writeFileSync(API_MD_PATH, renderMarkdown());
  console.log(`Wrote ${API_MD_PATH}`);
}
