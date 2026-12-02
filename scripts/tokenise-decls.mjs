/* Replace hardcoded hex with design tokens, but only inside declaration values.

   A hex is rewritten only when the text between it and the nearest preceding
   `{`, `}` or `;` is a single `property: value` pair whose property is a bare
   identifier. That boundary check is what stops a selector such as
   `button:focus-visible` being mistaken for a declaration.

   Custom properties (--foo: #hex) are never rewritten, so this cannot create a
   self-referential cycle.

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

const HEX = /#[0-9a-fA-F]{6}\b/g;
const PROP = /^[a-z-]+$/;

function rewrite(text) {
  let count = 0;
  const out = text.replace(HEX, (hex, offset) => {
    const name = token[hex.toLowerCase()];
    if (!name) return hex;

    const before = text.slice(0, offset);
    const boundary = Math.max(
      before.lastIndexOf('{'),
      before.lastIndexOf('}'),
      before.lastIndexOf(';')
    );
    const segment = before.slice(boundary + 1);
    const colon = segment.indexOf(':');
    if (colon < 0) return hex;

    const prop = segment.slice(0, colon).trim();
    if (!PROP.test(prop)) return hex;
    if (prop.startsWith('--')) return hex;

    count++;
    return `var(${name})`;
  });
  return { out, count };
}

let total = 0;
for (const file of files) {
  const src = readFileSync(file, 'utf8');
  let out = src;
  let count = 0;

  for (const m of [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)]) {
    const block = m[1];
    const r = rewrite(block);
    if (r.count) {
      out = out.replace(block, r.out);
      count += r.count;
    }
  }

  if (count) {
    total += count;
    console.log(`${file}: ${count} replacement(s)`);
    if (!dry) writeFileSync(file, out, 'utf8');
  }
}
console.log(`${dry ? 'DRY RUN — ' : ''}${total} replacement(s) across ${files.length} file(s)`);
