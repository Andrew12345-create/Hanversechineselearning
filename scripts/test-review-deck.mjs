/* Review deck contract: SM-2 scheduling must produce the documented intervals
   and the page must load its dependencies. */
import { readFileSync, existsSync } from 'node:fs';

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

const page = readFileSync('review.html', 'utf8');

/* Pull the schedule() function out of the page and exercise it directly. */
const match = page.match(/function schedule\(card, grade\) \{[\s\S]*?\n  \}/);
check('schedule() is present', !!match);

const DAY = 86400000;
let schedule = null;
if (match) {
  const fn = new Function('DAY', match[0] + '\nreturn schedule;')(DAY);
  schedule = fn;
}

if (schedule) {
  const first = schedule({}, 4);
  check('first good review sets a 1-day interval', first.interval === 1, `got ${first.interval}`);
  check('first good review counts one repetition', first.reps === 1, `got ${first.reps}`);
  check('due is one day out', Math.abs(first.due - (Date.now() + DAY)) < 5000);

  const second = schedule(first, 4);
  check('second good review sets a 6-day interval', second.interval === 6, `got ${second.interval}`);
  check('second good review counts two repetitions', second.reps === 2, `got ${second.reps}`);

  const third = schedule(second, 4);
  check('third good review multiplies by ease', third.interval === Math.round(6 * second.ease),
    `got ${third.interval}, ease ${second.ease}`);

  const lapse = schedule(third, 1);
  check('a lapse resets repetitions', lapse.reps === 0, `got ${lapse.reps}`);
  check('a lapse resets the interval to 1 day', lapse.interval === 1, `got ${lapse.interval}`);

  const easy = schedule({}, 5);
  check('easy raises ease above 2.5', easy.ease > 2.5, `got ${easy.ease}`);

  const hard = schedule({}, 3);
  check('barely-good lowers ease', hard.ease < 2.5, `got ${hard.ease}`);

  let floor = { ease: 1.3, reps: 0, interval: 0 };
  for (let i = 0; i < 20; i++) floor = schedule(floor, 0);
  check('ease never drops below 1.3', floor.ease >= 1.3, `got ${floor.ease}`);

  check('interval is always at least 1 day', [first, second, third, lapse, easy, hard]
    .every(c => c.interval >= 1));
}

/* Page contract. */
check('review.html loads hanverse.css', /hanverse\.css/.test(page));
check('review.html loads icons.js', /icons\.js/.test(page));
check('review.html loads search.js', /search\.js/.test(page));
check('review.html has a skip link', /class="skip-link"/.test(page));
check('review.html has one main landmark', (page.match(/id="main"/g) || []).length === 1);
check('review.html mounts the nav', /id="app-nav"/.test(page));
check('review.html mounts the footer', /id="app-footer"/.test(page));
check('review.html has one h1', (page.match(/<h1/g) || []).length === 1);
check('review.html is noindex', /name="robots" content="noindex"/.test(page));
check('review.html reads saved words', /\/api\/dictionary\/saves/.test(page));
check('review.html escapes user text', /function esc\(/.test(page));

console.log('');
if (failures) {
  console.log(`❌ ${failures} of ${checks} review-deck checks failed`);
  process.exit(1);
}
console.log(`✅ review deck verified (${checks} checks)`);
