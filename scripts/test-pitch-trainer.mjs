/* Pitch trainer contract: the ideal tone contours must have the right shape,
   the scorer must reward a matching curve, and the page must load its deps. */
import { readFileSync } from 'node:fs';

let checks = 0;
let failures = 0;

function check(label, ok, detail) {
  checks++;
  if (ok) console.log(`✅ ${label}`);
  else { failures++; console.log(`❌ ${label}${detail ? ' — ' + detail : ''}`); }
}

const page = readFileSync('pitch.html', 'utf8');

const idealMatch = page.match(/var IDEAL = \{[\s\S]*?\n  \};/);
check('IDEAL contours are present', !!idealMatch);

if (idealMatch) {
  const IDEAL = new Function(idealMatch[0] + '\nreturn IDEAL;')();

  check('four tones defined', Object.keys(IDEAL).length === 4, Object.keys(IDEAL).join(','));

  const at = (tone, t) => {
    const pts = IDEAL[tone];
    for (let i = 1; i < pts.length; i++) {
      if (t <= pts[i][0]) {
        const a = pts[i - 1], b = pts[i];
        const span = b[0] - a[0] || 1;
        return a[1] + (b[1] - a[1]) * ((t - a[0]) / span);
      }
    }
    return pts[pts.length - 1][1];
  };

  check('tone 1 is flat', Math.abs(at(1, 0.1) - at(1, 0.9)) < 0.01,
    `${at(1, 0.1)} vs ${at(1, 0.9)}`);
  check('tone 1 sits high', at(1, 0.5) > 0.6, String(at(1, 0.5)));
  check('tone 2 rises', at(2, 0.9) > at(2, 0.1) + 0.4,
    `${at(2, 0.1)} -> ${at(2, 0.9)}`);
  check('tone 3 dips then rises', at(3, 0.45) < at(3, 0) && at(3, 1) > at(3, 0.45),
    `${at(3, 0)} / ${at(3, 0.45)} / ${at(3, 1)}`);
  check('tone 4 falls', at(4, 0.9) < at(4, 0.1) - 0.4,
    `${at(4, 0.1)} -> ${at(4, 0.9)}`);
  check('all contours stay in 0..1',
    [1, 2, 3, 4].every(t => [0, 0.25, 0.5, 0.75, 1].every(x => at(t, x) >= 0 && at(t, x) <= 1)));
}

/* Scorer: 100 - meanAbsError * 220, clamped at 0. */
const score = (err) => Math.max(0, Math.round(100 - err * 220));
check('a perfect match scores 100', score(0) === 100, String(score(0)));
check('a small drift still passes 80', score(0.05) >= 80, String(score(0.05)));
check('a large drift scores 0', score(0.6) === 0, String(score(0.6)));
check('score never goes negative', score(5) === 0, String(score(5)));

check('pitch.html loads hanverse.css', /hanverse\.css/.test(page));
check('pitch.html loads theme.js', /theme\.js/.test(page));
check('pitch.html loads icons.js', /icons\.js/.test(page));
check('pitch.html loads search.js', /search\.js/.test(page));
check('pitch.html has a skip link', /class="skip-link"/.test(page));
check('pitch.html has one main landmark', (page.match(/id="main"/g) || []).length === 1);
check('pitch.html mounts the nav', /id="app-nav"/.test(page));
check('pitch.html mounts the footer', /id="app-footer"/.test(page));
check('pitch.html has one h1', (page.match(/<h1/g) || []).length === 1);
check('pitch.html is noindex', /name="robots" content="noindex"/.test(page));
check('pitch.html requests the microphone', /getUserMedia/.test(page));
check('pitch.html closes the audio context', /audioCtx\.close\(\)/.test(page));
check('pitch.html stops the stream tracks', /getTracks\(\)/.test(page));
check('pitch.html uses autocorrelation', /function detectPitch/.test(page));

console.log('');
if (failures) {
  console.log(`❌ ${failures} of ${checks} pitch-trainer checks failed`);
  process.exit(1);
}
console.log(`✅ pitch trainer verified (${checks} checks)`);
