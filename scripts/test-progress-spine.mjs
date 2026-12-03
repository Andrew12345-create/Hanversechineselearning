/* Progress spine contract: the streak derivation must be correct, the spine
   must be mounted on the three flow pages, and the constellation must derive
   its streak from progress rows rather than a field the API never returns. */
import { readFileSync, existsSync } from 'node:fs';

let checks = 0;
let failures = 0;

function check(label, ok, detail) {
  checks++;
  if (ok) console.log(`✅ ${label}`);
  else { failures++; console.log(`❌ ${label}${detail ? ' — ' + detail : ''}`); }
}

const spine = readFileSync('progress-spine.js', 'utf8');
const DAY = 86400000;

const match = spine.match(/function streakFrom\(rows\) \{[\s\S]*?\n  \}/);
check('streakFrom() is present', !!match);

if (match) {
  const dayKeySrc = 'function dayKey(d) { return new Date(d).toISOString().slice(0, 10); }';
  const streakFrom = new Function('DAY', dayKeySrc + '\n' + match[0] + '\nreturn streakFrom;')(DAY);
  const key = (offset) => new Date(Date.now() - offset * DAY).toISOString().slice(0, 10);

  check('no rows gives 0', streakFrom([]) === 0, String(streakFrom([])));
  check('today only gives 1', streakFrom([{ completed_at: new Date().toISOString() }]) === 1);
  check('today and yesterday gives 2', streakFrom([
    { completed_at: new Date().toISOString() },
    { completed_at: new Date(Date.now() - DAY).toISOString() }
  ]) === 2);
  check('a gap breaks the streak', streakFrom([
    { completed_at: new Date().toISOString() },
    { completed_at: new Date(Date.now() - 2 * DAY).toISOString() }
  ]) === 1);
  check('a stale streak gives 0', streakFrom([
    { completed_at: new Date(Date.now() - 5 * DAY).toISOString() }
  ]) === 0);
  check('rows without completed_at are ignored', streakFrom([
    { completed_at: null },
    { completed_at: new Date().toISOString() }
  ]) === 1);
  check('duplicate days count once', streakFrom([
    { completed_at: new Date().toISOString() },
    { completed_at: new Date().toISOString() }
  ]) === 1);
  check('five consecutive days gives 5', streakFrom(
    [0, 1, 2, 3, 4].map((d) => ({ completed_at: new Date(Date.now() - d * DAY).toISOString() }))
  ) === 5);
  check('day keys are ISO dates', key(0).length === 10, key(0));
}

check('spine reads /api/my/progress', /\/api\/my\/progress/.test(spine));
check('spine hides itself on failure', /h\.hidden = true/.test(spine));
check('spine links to the merged learn path', /learn\.html#pathSection/.test(spine));
check('spine escapes text', /function esc\(/.test(spine));

for (const page of ['learn.html', 'lesson.html']) {
  const html = readFileSync(page, 'utf8');
  check(`${page} mounts the spine`, /data-progress-spine/.test(html));
  check(`${page} loads progress-spine.js`, /progress-spine\.js/.test(html));
}

const constellation = readFileSync('constellation.html', 'utf8');
check('constellation derives streak from rows', /streakFromRows/.test(constellation));
check('constellation no longer reads streak_days', !/streak_days/.test(constellation));

console.log('');
if (failures) {
  console.log(`❌ ${failures} of ${checks} progress-spine checks failed`);
  process.exit(1);
}
console.log(`✅ progress spine verified (${checks} checks)`);
