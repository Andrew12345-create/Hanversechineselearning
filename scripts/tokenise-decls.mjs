/* Replace hardcoded hex with design tokens, but ONLY inside declarations whose
   property is not a custom property. Token definitions (--foo: #hex) are never
   rewritten, so this cannot create a self-referential cycle.
   Run: node scripts/tokenise-decls.mjs <file...> [--dry] */
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const files = args.filter(a => !a.startsWith('--'));

const css = readFileSync('hanverse.css', 'utf8');
const rootBlock = css.slice(css.indexOf(':root'), css.indexOf('/* Fonts'));
const token = {};
for (const m of rootBlock.matchAll(/(--[a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g)) {
  token[m[2].toLowerCase()] = m[1];
}

let total = 0;
for (const file of files) {
  const src = readFileSync(file, 'utf8');
  let out = src;
  let count = 0;

  out = out.replace(/(^|[;{\s])((?:--[a-z0-9-]+)|[a-z-]+)\s*:\s*([^;{}]*)/gi, (full, lead, prop, value) => {
    if (prop.startsWith('--')) return full;
    const next = value.replace(/#[0-9a-fA-F]{6}\b/g, hex => {
      const name = token[hex.toLowerCase()];
      if (!name) return hex;
      count++;
      return `var(${name})`;
    });
    return lead + prop + ': ' + next;
  });

  if (count) {
    total += count;
    console.log(`${file}: ${count} replacement(s)`);
    if (!dry) writeFileSync(file, out, 'utf8');
  }
}
console.log(`${dry ? 'DRY RUN — ' : ''}${total} replacement(s) across ${files.length} file(s)`);
