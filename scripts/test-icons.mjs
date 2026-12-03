/* Icon contract: every <use href="#i-..."> in a page must resolve to a symbol
   in the sprite, and every page that loads hanverse.css must load icons.js. */
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const SPRITE = 'assets/icons/hanverse-icons.svg';
let checks = 0;
let failures = 0;

function check(label, ok, detail) {
  checks++;
  if (ok) {
    console.log(`✅ ${label}`);
  } else {
    failures++;
    console.log(`❌ ${label}${detail ? ' — ' + detail : ''}`);
  }
}

check('sprite exists', existsSync(SPRITE), SPRITE);
const sprite = existsSync(SPRITE) ? readFileSync(SPRITE, 'utf8') : '';
const symbols = new Set([...sprite.matchAll(/<symbol id="([^"]+)"/g)].map(m => m[1]));

check('sprite has symbols', symbols.size > 0, `${symbols.size} symbols`);
check('sprite is not empty', sprite.length > 1000, `${sprite.length} bytes`);
check('sprite is hidden from AT', /aria-hidden="true"/.test(sprite));
check('sprite has no external refs', !/href="https?:/.test(sprite));

const pages = readdirSync('.').filter(f => f.endsWith('.html'));
const uses = new Map();
const missingIconsJs = [];

for (const page of pages) {
  const src = readFileSync(page, 'utf8');
  for (const m of src.matchAll(/<use\s+href="#([^"]+)"/g)) {
    if (!uses.has(m[1])) uses.set(m[1], []);
    uses.get(m[1]).push(page);
  }
  if (/hanverse\.css/.test(src) && !/icons\.js/.test(src) && !/http-equiv="refresh"/.test(src)) missingIconsJs.push(page);
}

check('pages reference at least one icon', uses.size > 0, `${uses.size} distinct`);

const unresolved = [...uses.entries()].filter(([id]) => !symbols.has(id));
check(
  'every <use> resolves to a symbol',
  unresolved.length === 0,
  unresolved.map(([id, ps]) => `${id} in ${[...new Set(ps)].join(',')}`).join('; ')
);

check(
  'every hanverse.css page loads icons.js',
  missingIconsJs.length === 0,
  missingIconsJs.join(', ')
);

const custom = ['i-panda', 'i-tones', 'i-hanzi-grid', 'i-levels', 'i-pinyin'];
const missingCustom = custom.filter(id => !symbols.has(id));
check('HanVerse custom marks present', missingCustom.length === 0, missingCustom.join(', '));

console.log(`\n${failures ? '❌' : '✅'} ${checks - failures}/${checks} icon checks passed`);
if (failures) process.exit(1);
