/* Assert that :root blocks are byte-identical to a snapshot and that no
   custom property references itself. Run: node scripts/verify-tokens.mjs <snapshot.json> */
import { readFileSync, readdirSync } from 'node:fs';

const snapshot = JSON.parse(readFileSync(process.argv[2], 'utf8'));
let changed = 0;
let cycles = 0;

for (const file of Object.keys(snapshot)) {
  const now = [...readFileSync(file, 'utf8').matchAll(/:root\s*\{[\s\S]*?\}/g)].map(m => m[0]).join('\n');
  if (now !== snapshot[file]) {
    changed++;
    console.log('CHANGED :root in ' + file);
  }
  for (const m of now.matchAll(/(--[a-z0-9-]+):\s*var\((--[a-z0-9-]+)\)/g)) {
    if (m[1] === m[2]) {
      cycles++;
      console.log('CYCLE ' + file + ' ' + m[1]);
    }
  }
}

console.log(changed ? changed + ' files changed :root' : '0 files changed :root');
console.log(cycles ? cycles + ' cycles' : '0 cycles');
process.exitCode = changed || cycles ? 1 : 0;
