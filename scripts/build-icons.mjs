/* Build the HanVerse icon sprite from Lucide (ISC licence).
   Emits assets/icons/hanverse-icons.svg with one <symbol> per icon, plus the
   HanVerse-specific marks that no generic set carries.

   Run: node scripts/build-icons.mjs [--dry] */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const nodes = require('lucide-static/icon-nodes.json');

const dry = process.argv.includes('--dry');
const OUT = 'assets/icons/hanverse-icons.svg';

/* name -> lucide icon. Names are the public API used as #i-<name>. */
const LUCIDE = {
  home: 'house',
  learn: 'book-open',
  practice: 'dumbbell',
  play: 'gamepad-2',
  talk: 'message-circle',
  user: 'user',
  users: 'users',
  settings: 'settings',
  search: 'search',
  close: 'x',
  check: 'check',
  'check-circle': 'circle-check',
  alert: 'triangle-exclamation-point',
  info: 'info',
  star: 'star',
  flame: 'flame',
  trophy: 'trophy',
  target: 'target',
  sparkles: 'sparkles',
  lock: 'lock',
  unlock: 'lock-open',
  eye: 'eye',
  'eye-off': 'eye-off',
  book: 'book',
  library: 'library',
  notebook: 'notebook-pen',
  school: 'school',
  graduation: 'graduation-cap',
  sprout: 'sprout',
  heart: 'heart',
  brain: 'brain',
  zap: 'zap',
  shield: 'shield',
  globe: 'globe',
  rocket: 'rocket',
  volume: 'volume-2',
  mic: 'mic',
  headphones: 'headphones',
  calendar: 'calendar',
  clock: 'clock',
  chart: 'chart-column',
  trend: 'trending-up',
  mail: 'mail',
  bell: 'bell',
  credit: 'credit-card',
  receipt: 'receipt',
  download: 'download',
  upload: 'upload',
  print: 'printer',
  edit: 'pencil',
  trash: 'trash',
  plus: 'plus',
  minus: 'minus',
  'chevron-right': 'chevron-right',
  'chevron-left': 'chevron-left',
  'chevron-down': 'chevron-down',
  'chevron-up': 'chevron-up',
  'arrow-right': 'arrow-right',
  'arrow-left': 'arrow-left',
  'external-link': 'external-link',
  logout: 'log-out',
  login: 'log-in',
  menu: 'menu',
  more: 'ellipsis',
  grid: 'layout-grid',
  list: 'list',
  filter: 'funnel',
  refresh: 'refresh-cw',
  save: 'save',
  copy: 'copy',
  link: 'link',
  share: 'share-2',
  wifi: 'wifi',
  'wifi-off': 'wifi-off',
  database: 'database',
  server: 'server',
  activity: 'activity',
  'map-pin': 'map-pin',
  compass: 'compass',
  route: 'route',
  flag: 'flag',
  award: 'award',
  medal: 'medal',
  gift: 'gift',
  crown: 'crown',
  spark: 'sparkle',
  moon: 'moon',
  sun: 'sun',
  languages: 'languages',
  pen: 'pen-tool',
  brush: 'brush',
  layers: 'layers',
  puzzle: 'puzzle',
  lightbulb: 'lightbulb',
  message: 'message-square',
  send: 'send',
  'thumbs-up': 'thumbs-up',
  'rotate-ccw': 'rotate-ccw',
  'log-in': 'log-in',
  'log-out': 'log-out'
};

/* HanVerse marks: drawn to the same 24x24 grid and 1.8 stroke as Lucide so the
   family stays coherent. These carry meaning no generic set has. */
const CUSTOM = {
  /* Panda ear + eye — the brand mark, matching HanPan's silhouette. */
  panda:
    '<circle cx="12" cy="12" r="8.5"/>' +
    '<circle cx="6.2" cy="5.8" r="2.6"/>' +
    '<circle cx="17.8" cy="5.8" r="2.6"/>' +
    '<circle cx="9.2" cy="11" r="1.5" fill="currentColor" stroke="none"/>' +
    '<circle cx="14.8" cy="11" r="1.5" fill="currentColor" stroke="none"/>' +
    '<path d="M10.4 15.2a2.6 2.6 0 0 0 3.2 0"/>',
  /* The four Mandarin tone marks. */
  tones:
    '<path d="M3 6h6"/><path d="M3 12h6"/><path d="M3 18h6"/>' +
    '<path d="M14 4.5c1.6 0 2.6 1.1 2.6 2.6S15.6 9.7 14 9.7"/>' +
    '<path d="M14 11.5c1.6 0 2.6 1.1 2.6 2.6S15.6 16.7 14 16.7"/>' +
    '<path d="M13 19.5h4"/><path d="M15 17.5v4"/>',
  /* Hanzi practice grid (田字格). */
  'hanzi-grid':
    '<rect x="3" y="3" width="18" height="18" rx="2"/>' +
    '<path d="M12 3v18"/><path d="M3 12h18"/>' +
    '<path d="M7.5 7.5 16.5 16.5" stroke-dasharray="1.5 2.5"/>' +
    '<path d="M16.5 7.5 7.5 16.5" stroke-dasharray="1.5 2.5"/>',
  /* YCT progression ladder. */
  levels:
    '<path d="M3 20h4v-4H3z"/><path d="M10 20h4v-8h-4z"/><path d="M17 20h4V8h-4z"/>' +
    '<path d="M3 12 8 7l4 3 6-6"/>',
  /* Pinyin tone-marked vowel. */
  pinyin:
    '<path d="M4 17c0-3.3 2.2-6 5-6s5 2.7 5 6"/>' +
    '<path d="M14 11v6"/><path d="M19 6.5c0 1.4-1.1 2.5-2.5 2.5"/>'
};

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function symbolFromNodes(id, list) {
  const body = list.map(([tag, attrs]) => {
    const a = Object.entries(attrs)
      .filter(([k]) => k !== 'key')
      .map(([k, v]) => `${k}="${esc(String(v))}"`)
      .join(' ');
    return `<${tag}${a ? ' ' + a : ''}/>`;
  }).join('');
  return `  <symbol id="i-${id}" viewBox="0 0 24 24">${body}</symbol>`;
}

const symbols = [];
const missing = [];

for (const [name, lucideName] of Object.entries(LUCIDE)) {
  const list = nodes[lucideName];
  if (!list) { missing.push(`${name} -> ${lucideName}`); continue; }
  symbols.push(symbolFromNodes(name, list));
}
for (const [name, body] of Object.entries(CUSTOM)) {
  symbols.push(`  <symbol id="i-${name}" viewBox="0 0 24 24">${body}</symbol>`);
}

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true" focusable="false">\n` +
  `<!-- HanVerse icon sprite. Stroke icons sourced from Lucide (ISC licence);\n` +
  `     HanVerse marks (panda, tones, hanzi-grid, levels, pinyin) are original.\n` +
  `     Generated by scripts/build-icons.mjs - do not edit by hand. -->\n` +
  symbols.join('\n') +
  `\n</svg>\n`;

if (!dry) {
  mkdirSync('assets/icons', { recursive: true });
  writeFileSync(OUT, svg, 'utf8');
}

console.log(`${dry ? 'DRY RUN — ' : ''}${symbols.length} symbol(s) -> ${OUT}`);
console.log(`  lucide ${symbols.length - Object.keys(CUSTOM).length}, custom ${Object.keys(CUSTOM).length}`);
console.log(`  bytes ${svg.length}`);
if (missing.length) {
  console.log('  MISSING from lucide-static:');
  missing.forEach(m => console.log('    ' + m));
  process.exitCode = 1;
}
