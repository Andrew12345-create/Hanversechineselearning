/* Wrap mascot <img> tags in <picture> with WebP srcset, keeping the PNG as the
   fallback. sizes is taken from the img width attribute so the browser picks
   the smallest variant that still covers the device pixel ratio.

   Run: node scripts/wire-images.mjs [--dry] */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';

const dry = process.argv.includes('--dry');
const IMG = /<img\b([^>]*?)src="(assets\/mascot\/states\/[^"]+?)(?:-\d+)?\.png"([^>]*?)>/g;
const changed = [];
let total = 0;

for (const file of readdirSync('.').filter(f => f.endsWith('.html'))) {
  const src = readFileSync(file, 'utf8');
  let hits = 0;

  const next = src.replace(IMG, (whole, pre, base, post) => {
    if (whole.includes('<picture')) return whole;

    const widthMatch = /\bwidth="(\d+)"/.exec(pre + post);
    const width = widthMatch ? Number(widthMatch[1]) : 96;
    const variants = [200, 400, 800].filter(w => existsSync(`${base}-${w}.webp`));
    if (!variants.length) return whole;

    const srcset = variants.map(w => `${base}-${w}.webp ${w}w`).join(', ');
    hits++;
    return `<picture><source type="image/webp" srcset="${srcset}" sizes="${width}px">` +
      `<img${pre}src="${base}.png"${post}></picture>`;
  });

  if (hits) {
    changed.push(`${file}: ${hits}`);
    total += hits;
    if (!dry) writeFileSync(file, next, 'utf8');
  }
}

console.log(`${dry ? 'DRY RUN — ' : ''}${total} image(s) wrapped in ${changed.length} file(s)`);
changed.forEach(c => console.log('  ' + c));
