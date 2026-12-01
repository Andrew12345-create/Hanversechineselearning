/* Generate responsive WebP variants for the mascot PNGs.
   The source art is 1254x1254 at ~1 MB but renders at 70-190 CSS px, so the
   PNGs are 5-15x larger than any display size needs.

   Run: node scripts/build-images.mjs [--dry] */
import { readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const DIR = 'assets/mascot/states';
const WIDTHS = [200, 400, 800];
const dry = process.argv.includes('--dry');

const kb = n => `${(n / 1024).toFixed(0)}KB`;
let savedTotal = 0;
let written = 0;

for (const file of readdirSync(DIR).filter(f => f.endsWith('.png'))) {
  const src = join(DIR, file);
  const base = file.replace(/\.png$/, '');
  const srcSize = statSync(src).size;
  const meta = await sharp(src).metadata();
  const line = [];

  for (const width of WIDTHS) {
    if (width > meta.width) continue;
    const out = join(DIR, `${base}-${width}.webp`);
    const buf = await sharp(src)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 82, effort: 5 })
      .toBuffer();

    if (!dry) {
      const { writeFileSync } = await import('node:fs');
      writeFileSync(out, buf);
    }
    written++;
    line.push(`${width}w ${kb(buf.length)}`);
    savedTotal += srcSize - buf.length;
  }

  console.log(`${file.padEnd(24)} ${meta.width}x${meta.height} ${kb(srcSize).padStart(7)}  ->  ${line.join('  ')}`);
}

console.log(`\n${dry ? 'DRY RUN — ' : ''}${written} variant(s) written`);
console.log(`total saved vs PNG: ${(savedTotal / 1024 / 1024).toFixed(1)} MB`);
