/* One-off: move page-local primary .btn rules onto the shared button scale
   (--btn-h-* / --btn-pad-*). Deliberate size variants (.btn-sm, .btn-xs,
   .btn-p, .btn-s, .btn-link, .btn-continue) are left untouched because they
   encode intent. Run: node scripts/normalize-buttons.mjs [--dry] */
import { readFileSync, writeFileSync } from 'node:fs';

const dry = process.argv.includes('--dry');

/* file -> [ [ruleSelector, oldPadding, newPadding, oldMinHeight, newMinHeight] ] */
const PLAN = {
  '404.html': [['.btn', '13px 26px', 'var(--btn-pad-lg)', null, 'var(--btn-h-lg)']],
  'banned.html': [['.btn', '12px 28px', 'var(--btn-pad-lg)', null, 'var(--btn-h-lg)']],
  'class.html': [['.btn', '13px 22px', 'var(--btn-pad-md)', null, 'var(--btn-h-md)']],
  'offline.html': [['.btn', '14px 32px', 'var(--btn-pad-lg)', null, 'var(--btn-h-lg)']],
  'parents.html': [['.btn', '14px 24px', 'var(--btn-pad-md)', null, 'var(--btn-h-md)']],
  'payment.html': [['.btn', '16px', 'var(--btn-pad-md)', null, 'var(--btn-h-lg)']],
  'placement.html': [['.btn-primary', '14px 36px', 'var(--btn-pad-lg)', null, 'var(--btn-h-lg)']],
  'reset-password.html': [['.btn', '14px', 'var(--btn-pad-md)', null, 'var(--btn-h-lg)']],
  'verify-email.html': [['.btn', '14px 32px', 'var(--btn-pad-lg)', null, 'var(--btn-h-lg)']],
  'worksheets.html': [['.btn', '10px 18px', 'var(--btn-pad-md)', '44px', 'var(--btn-h-md)']],
  'lesson.html': [['.btn', '11px 17px', 'var(--btn-pad-md)', null, 'var(--btn-h-md)']],
  'index.html': [
    ['.btn-primary', '0 24px', 'var(--btn-pad-lg)', '50px', 'var(--btn-h-lg)'],
    ['.btn-coral', '0 24px', 'var(--btn-pad-lg)', '50px', 'var(--btn-h-lg)'],
    ['.btn-ghost', '0 22px', 'var(--btn-pad-md)', '50px', 'var(--btn-h-lg)']
  ]
};

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let changed = 0;

for (const [file, rules] of Object.entries(PLAN)) {
  let src = readFileSync(file, 'utf8');
  const before = src;

  for (const [sel, oldPad, newPad, oldMh, newMh] of rules) {
    /* Match the rule block for this selector and rewrite padding/min-height
       inside it only. */
    const re = new RegExp(`(${esc(sel)}\\s*\\{)([^}]*)(\\})`, 'g');
    src = src.replace(re, (full, open, body, close) => {
      let next = body;
      if (oldPad) {
        next = next.replace(
          new RegExp(`padding:\\s*${esc(oldPad)}\\s*;`),
          `padding: ${newPad};`
        );
      }
      if (newMh) {
        if (oldMh) {
          next = next.replace(
            new RegExp(`min-height:\\s*${esc(oldMh)}\\s*;`),
            `min-height: ${newMh};`
          );
        } else if (!/min-height:/.test(next)) {
          next = next.replace(/^(\s*)/, `$1min-height: ${newMh}; `);
        }
      }
      return open + next + close;
    });
  }

  if (src !== before) {
    changed += 1;
    if (!dry) writeFileSync(file, src, 'utf8');
    console.log(`  ${file}`);
  } else {
    console.log(`  ${file} (no change)`);
  }
}

console.log(`${dry ? 'DRY RUN — ' : ''}${changed} file(s) updated`);
