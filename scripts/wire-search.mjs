/* One-off: load search.js after shared-nav.js on every page that mounts the
   shared nav. Run: node scripts/wire-search.mjs [--dry] */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const dry = process.argv.includes('--dry');
const TAG = /<script src="shared-nav\.js[^"]*"><\/script>/;
const changed = [];
const skipped = [];

for (const file of readdirSync('.').filter(f => f.endsWith('.html'))) {
  const src = readFileSync(file, 'utf8');
  if (!src.includes('id="app-nav"')) continue;
  if (src.includes('search.js')) { skipped.push(`${file} (already wired)`); continue; }

  const m = TAG.exec(src);
  if (!m) { skipped.push(`${file} (no shared-nav tag)`); continue; }

  const insert = m[0] + '<script src="search.js?v=1"></script>';
  const next = src.slice(0, m.index) + insert + src.slice(m.index + m[0].length);

  changed.push(file);
  if (!dry) writeFileSync(file, next, 'utf8');
}

console.log(`${dry ? 'DRY RUN — ' : ''}${changed.length} file(s) wired`);
changed.forEach(c => console.log('  ' + c));
if (skipped.length) {
  console.log('skipped:');
  skipped.forEach(s => console.log('  ' + s));
}
