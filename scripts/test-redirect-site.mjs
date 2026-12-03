/* Redirect-site contract: the retired host must 301 every path to the live
   host with the path preserved, and must not be indexable. */
import { readFileSync, existsSync } from 'node:fs';

let checks = 0;
let failures = 0;

function check(label, ok, detail) {
  checks++;
  if (ok) console.log(`✅ ${label}`);
  else { failures++; console.log(`❌ ${label}${detail ? ' — ' + detail : ''}`); }
}

const LIVE = 'https://hanverse.netlify.app';
const DEAD = 'learn-hanverse.netlify.app';

check('redirect-site/_redirects exists', existsSync('redirect-site/_redirects'));
check('redirect-site/netlify.toml exists', existsSync('redirect-site/netlify.toml'));
check('redirect-site/index.html exists', existsSync('redirect-site/index.html'));

if (existsSync('redirect-site/_redirects')) {
  const rules = readFileSync('redirect-site/_redirects', 'utf8')
    .split('\n')
    .map(l => l.trim())
    .filter(l => l && !l.startsWith('#'));

  check('exactly one redirect rule', rules.length === 1, `got ${rules.length}`);

  const parts = (rules[0] || '').split(/\s+/);
  check('rule has from, to and status', parts.length >= 3, rules[0]);
  check('from matches every path', parts[0] === '/*', parts[0]);
  check('to preserves the path with :splat', parts[1] === `${LIVE}/:splat`, parts[1]);
  check('status is 301', parts[2] === '301!' || parts[2] === '301', parts[2]);
  check('rule is forced', parts[2].endsWith('!') || parts[3] === '!', parts[2] + ' ' + (parts[3] || ''));
  check('rule never targets the dead host', !rules[0].includes(DEAD), rules[0]);
}

if (existsSync('redirect-site/netlify.toml')) {
  const toml = readFileSync('redirect-site/netlify.toml', 'utf8');
  check('toml publishes the folder root', /publish\s*=\s*"\."/.test(toml));
  check('toml redirect is 301', /status\s*=\s*301/.test(toml));
  check('toml redirect is forced', /force\s*=\s*true/.test(toml));
  check('toml preserves the path', /:splat/.test(toml));
  check('toml targets the live host', toml.includes(LIVE));
  check('toml never targets the dead host', !toml.includes(DEAD));
}

if (existsSync('redirect-site/index.html')) {
  const html = readFileSync('redirect-site/index.html', 'utf8');
  check('fallback is noindex', /name="robots" content="noindex"/.test(html));
  check('fallback has a meta refresh', /http-equiv="refresh"/.test(html));
  check('fallback canonical points at the live host', html.includes(`rel="canonical" href="${LIVE}/"`));
  check('fallback script preserves the path', /location\.pathname/.test(html));
  check('fallback links to the live host', html.includes(`href="${LIVE}/"`));
  check('fallback never targets the dead host', !html.includes(DEAD));
}

/* The main site must not carry a self-redirect to the dead host. */
const mainRedirects = existsSync('dist/_redirects') ? readFileSync('dist/_redirects', 'utf8') : '';
check('built _redirects has no dead-host rule', !mainRedirects.includes(DEAD));

/* A Netlify build on the live site must publish every page. SITE_NAME=hanverse
   used to select the marketing-only target, which 404'd every app page. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as pjoin } from 'node:path';

const scratch = mkdtempSync(pjoin(tmpdir(), 'hv-netlify-'));
try {
  const out = execFileSync(process.execPath, ['scripts/build-split.mjs'], {
    env: { ...process.env, NETLIFY: 'true', SITE_NAME: 'hanverse', DIST_DIR: scratch },
    encoding: 'utf8'
  });
  check('netlify build succeeds on the live site', true);
  check('netlify build targets all pages', /target=all/.test(out), out.trim().split('\n')[0]);

  const html = readdirSync(scratch).filter(f => f.endsWith('.html'));
  check('netlify build emits every page', html.length >= 45, `${html.length} pages`);

  for (const page of ['learn.html', 'dictionary.html', 'roadmap.html', 'practice.html', 'explore.html', 'login.html']) {
    check(`netlify build includes ${page}`, html.includes(page));
  }

  const redirects = readFileSync(pjoin(scratch, '_redirects'), 'utf8');
  for (const clean of ['/learn', '/dictionary', '/roadmap', '/practice']) {
    check(`netlify build rewrites ${clean}`, new RegExp(`^${clean}\\s+${clean}\\.html\\s+200$`, 'm').test(redirects));
  }
} catch (err) {
  check('netlify build succeeds on the live site', false, String(err.message).slice(0, 120));
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

console.log('');
if (failures) {
  console.log(`❌ ${failures} of ${checks} redirect-site checks failed`);
  process.exit(1);
}
console.log(`✅ redirect site verified (${checks} checks)`);
