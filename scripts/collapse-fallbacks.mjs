/* Collapse `var(--x, var(--x))` to `var(--x)`. A fallback that names the same
   token it falls back from is dead weight left behind by hex-to-token rewrites.
   Run: node scripts/collapse-fallbacks.mjs [--dry] */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const dry = process.argv.includes('--dry');
const PATTERN = /var\((--[a-z0-9-]+)\s*,\s*var\(\1\)\)/g;

let total = 0;
for (const file of readdirSync('.').filter(f => f.endsWith('.html'))) {
  const src = readFileSync(file, 'utf8');
  const count = (src.match(PATTERN) || []).length;
  if (!count) continue;
  total += count;
  console.log(`${file}: ${count}`);
  if (!dry) writeFileSync(file, src.replace(PATTERN, 'var($1)'), 'utf8');
}
console.log(`${dry ? 'DRY RUN — ' : ''}${total} fallback(s) collapsed`);
