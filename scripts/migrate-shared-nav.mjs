/* One-off: replace hand-written <nav id="navbar"> blocks with the shared
   shared-nav.js mount so every page renders the canonical nav (which includes
   Dictionary) instead of a drifted 5-link copy. */
import { readFileSync, writeFileSync } from 'node:fs';

const PAGES = [
  'dashboard.html', 'explore.html', 'learn.html', 'lesson.html', 'parents.html',
  'practice.html', 'profile.html', 'roadmap.html', 'talk.html'
];

const dry = process.argv.includes('--dry');
const report = [];

for (const file of PAGES) {
  let src = readFileSync(file, 'utf8');
  const before = src;

  /* 1. Swap the hand-written nav for the mount point. */
  src = src.replace(
    /<nav class="nav" id="navbar"[^>]*>[\s\S]*?<\/nav>/,
    '<div id="app-nav"></div>'
  );

  /* 2. Load shared-nav.js before hanverse.js (it must bind first). */
  if (!/shared-nav\.js/.test(src)) {
    if (/<script src="hanverse\.js/.test(src)) {
      src = src.replace(
        /(\s*)<script src="hanverse\.js/,
        '$1<script src="shared-nav.js"></script>$1<script src="hanverse.js'
      );
    } else {
      /* No hanverse.js on this page — put it before nav-user.js instead. */
      src = src.replace(
        /(\s*)<script src="nav-user\.js/,
        '$1<script src="shared-nav.js"></script>$1<script src="nav-user.js'
      );
    }
  }

  const changed = src !== before;
  report.push(`${file}: ${changed ? 'rewritten' : 'NO CHANGE'}`);
  if (changed && !dry) writeFileSync(file, src, 'utf8');
}

console.log(`${dry ? 'DRY RUN — ' : ''}${report.filter(r => r.includes('rewritten')).length}/${PAGES.length} rewritten`);
report.forEach(r => console.log('  ' + r));
