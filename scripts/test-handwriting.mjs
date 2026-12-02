/* Handwriting scorer contract: the scoring maths must discriminate a good trace
   from a bad one, and the practice page must load its dependencies. */
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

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

const src = readFileSync('handwriting.js', 'utf8');

/* Load the IIFE with just enough browser surface to evaluate. */
const sandbox = {
  window: { devicePixelRatio: 1 },
  document: { documentElement: {} },
  getComputedStyle: () => ({ getPropertyValue: () => '#000' }),
  console
};
sandbox.window.window = sandbox.window;
vm.createContext(sandbox);
vm.runInContext(src, sandbox);

const H = sandbox.window.HanVerseHandwriting;
check('exposes mount', H && typeof H.mount === 'function');
check('exposes scoreStroke', H && typeof H.scoreStroke === 'function');
check('exposes resample', H && typeof H.resample === 'function');

const ref = [[0, 0], [100, 0], [200, 0], [300, 0]];

const perfect = H.scoreStroke([[0, 0], [100, 0], [200, 0], [300, 0]], ref);
check('perfect trace scores 100', perfect.score === 100, `got ${perfect.score}`);
check('perfect trace has zero deviation', perfect.deviation === 0, `got ${perfect.deviation}`);

const offset = H.scoreStroke([[0, 40], [100, 40], [200, 40], [300, 40]], ref);
check('offset trace scores between 1 and 99', offset.score > 0 && offset.score < 100, `got ${offset.score}`);
check('offset trace reports its deviation', offset.deviation === 40, `got ${offset.deviation}`);

const scribble = H.scoreStroke([[0, 300], [300, 0]], ref);
check('scribble scores 0', scribble.score === 0, `got ${scribble.score}`);

check('score is monotonic in deviation', perfect.score > offset.score && offset.score > scribble.score,
  `${perfect.score} > ${offset.score} > ${scribble.score}`);

check('resample returns the requested count', H.resample(ref, 24).length === 24);
check('resample handles a single point', H.resample([[5, 5]], 24).length === 1);
check('resample handles a zero-length path', H.resample([[5, 5], [5, 5]], 24).length >= 1);

/* The page must exist and load what it needs. */
check('handwriting.html exists', existsSync('handwriting.html'));
if (existsSync('handwriting.html')) {
  const page = readFileSync('handwriting.html', 'utf8');
  check('page loads handwriting.js', /handwriting\.js/.test(page));
  check('page loads hanverse.css', /hanverse\.css/.test(page));
  check('page loads icons.js', /icons\.js/.test(page));
  check('page loads search.js', /search\.js/.test(page));
  check('page has a skip link', /class="skip-link"/.test(page));
  check('page has one main landmark', (page.match(/id="main"/g) || []).length === 1);
  check('page mounts the nav', /id="app-nav"/.test(page));
  check('page mounts the footer', /id="app-footer"/.test(page));
  check('page has one h1', (page.match(/<h1/g) || []).length === 1);
  check('page is noindex', /name="robots" content="noindex"/.test(page));
}

/* The component styles must live in the shared stylesheet, not the page. */
const css = readFileSync('hanverse.css', 'utf8');
check('shared css styles .hw-root', /\.hw-root\s*\{/.test(css));
check('shared css styles .hw-canvas', /\.hw-canvas\s*\{/.test(css));
check('canvas disables touch scrolling', /\.hw-canvas[^}]*touch-action:\s*none/.test(css));

console.log('');
if (failures) {
  console.log(`❌ ${failures} of ${checks} handwriting checks failed`);
  process.exit(1);
}
console.log(`✅ handwriting scorer verified (${checks} checks)`);
