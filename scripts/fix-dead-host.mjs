/* Rewrite references to the retired learn-hanverse.netlify.app host so pages
   work on whatever host actually serves them. Internal links become relative;
   canonical, og:url and og:image become relative too, which resolves against
   the document URL. Run with --dry to preview. */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const HOST = /https?:\/\/learn-hanverse\.netlify\.app/gi;
const dry = process.argv.includes('--dry');
const root = process.cwd();

const files = readdirSync(root).filter(f => /\.(html|js|mjs|xml|txt|webmanifest)$/.test(f));
let changed = 0;
let total = 0;

for (const f of files) {
  const before = readFileSync(f, 'utf8');
  if (!HOST.test(before)) continue;
  HOST.lastIndex = 0;

  let after = before.replace(HOST, '');

  /* A bare host with no path becomes "./" rather than an empty string. */
  after = after.replace(/href=""|content=""/g, m => m.replace('""', '"./"'));

  const n = (before.match(HOST) || []).length;
  HOST.lastIndex = 0;
  total += n;
  changed++;

  if (dry) {
    console.log(`${f}: ${n} refs`);
  } else {
    writeFileSync(f, after);
    console.log(`${f}: ${n} refs rewritten`);
  }
}

console.log('');
console.log(`${dry ? 'would rewrite' : 'rewrote'} ${total} refs across ${changed} files`);
