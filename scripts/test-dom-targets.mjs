/* Every element a page writes to must exist in that page.
   learn.html and roadmap.html both ran $("userName").textContent = n while no
   element carried id="userName", which threw
   "Cannot set properties of null (setting 'textContent')" and replaced the
   whole page with the error panel. This suite catches that class of bug. */
import { readdirSync, readFileSync } from 'node:fs';

let checks = 0;
let failures = 0;

function check(label, ok, detail) {
  checks++;
  if (ok) console.log(`✅ ${label}`);
  else { failures++; console.log(`❌ ${label}${detail ? ' — ' + detail : ''}`); }
}

const pages = readdirSync('.').filter(f => f.endsWith('.html')).sort();

/* Matches $("id").textContent and getElementById("id").textContent, capturing
   whether the call sits behind an if($("id")) guard. */
const WRITE = /(if\s*\(\s*(?:\$|document\.getElementById)\(\s*['"]([\w-]+)['"]\s*\)\s*\)\s*)?(?:\$|document\.getElementById)\(\s*['"]([\w-]+)['"]\s*\)\s*\.textContent/g;

const offenders = [];

for (const page of pages) {
  const src = readFileSync(page, 'utf8');

  /* Any id that appears in markup or in a template string counts as present. */
  const ids = new Set([...src.matchAll(/id=["'`]([\w-]+)["'`]/g)].map(m => m[1]));

  for (const m of src.matchAll(WRITE)) {
    const guarded = Boolean(m[1]);
    const id = m[3];
    if (guarded) continue;
    if (ids.has(id)) continue;
    offenders.push(`${page}: $("${id}").textContent`);
  }
}

check('no unguarded textContent write targets a missing id', offenders.length === 0,
  offenders.slice(0, 6).join('; '));

/* The two pages that carried the bug must still render their hero name. */
for (const page of ['learn.html', 'roadmap.html']) {
  const src = readFileSync(page, 'utf8');
  check(`${page} guards the userName write`,
    /if\s*\(\s*\$\("userName"\)\s*\)\s*\$\("userName"\)\.textContent/.test(src));
  check(`${page} still writes heroName or xpChip`,
    /\$\("heroName"\)\.textContent|\$\("xpChip"\)\.textContent/.test(src));
}

console.log('');
if (failures) {
  console.log(`❌ ${failures} of ${checks} DOM target checks failed`);
  process.exit(1);
}
console.log(`✅ DOM targets verified (${checks} checks)`);
