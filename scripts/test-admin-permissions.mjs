/* Contract check: every admin route registered anywhere in functions/ must map
   to a permission in server.js's adminPermissionForRequest, otherwise
   verifyAdminToken answers 403 for every admin including super_admin.

   Run: node scripts/test-admin-permissions.mjs */
import { readFileSync, readdirSync } from 'node:fs';

let passed = 0;
let failed = 0;

function test(name, condition, detail) {
  if (condition) {
    passed++;
    console.log(`✅ ${name}`);
  } else {
    failed++;
    console.log(`❌ ${name}${detail ? `\n     ${detail}` : ''}`);
  }
}

/* Pull a top-level function out of a source file by brace matching. */
function extractFunction(src, name) {
  const start = src.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`function ${name} not found`);
  let depth = 0;
  for (let i = src.indexOf('{', start); i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) return src.slice(start, i + 1);
  }
  throw new Error(`unbalanced braces in ${name}`);
}

const server = readFileSync(new URL('../functions/server.js', import.meta.url), 'utf8');

const permissionFor = new Function(
  'req',
  `${extractFunction(server, 'adminPermissionForRequest')}; return adminPermissionForRequest(req);`
);
const needsReauth = new Function(
  'req',
  `${extractFunction(server, 'requiresAdminReauthentication')}; return requiresAdminReauthentication(req);`
);

/* Every router.<method>('/admin/...') gated by verifyAdminToken across the
   backend modules. Routes that authenticate differently (the elevation
   endpoint itself) are not subject to the permission map. */
const ROUTE = /router\.(get|post|put|patch|delete)\(\s*'(\/admin\/[^']*)'([^\n]*)/g;
const routes = [];
for (const file of readdirSync(new URL('../functions/', import.meta.url))) {
  if (!file.endsWith('.js')) continue;
  const src = readFileSync(new URL(`../functions/${file}`, import.meta.url), 'utf8');
  for (const match of src.matchAll(ROUTE)) {
    if (!match[3].includes('verifyAdminToken')) continue;
    routes.push({
      file,
      method: match[1].toUpperCase(),
      path: match[2].replace(/:[A-Za-z_]+/g, '1')
    });
  }
}

console.log('▶ Admin route coverage');

test('admin routes were discovered', routes.length > 20, `found ${routes.length}`);

const unmapped = routes.filter(r => !permissionFor({ path: r.path, method: r.method, body: {} }));
test(
  'every admin route maps to a permission',
  unmapped.length === 0,
  unmapped.map(r => `${r.method} ${r.path} (${r.file})`).join('\n     ')
);

/* The specific routes that were unreachable before this check existed. */
const previouslyBroken = [
  ['GET', '/admin/dictionary'],
  ['POST', '/admin/dictionary'],
  ['PATCH', '/admin/dictionary/1/review'],
  ['GET', '/admin/compliance/deletion-requests'],
  ['PATCH', '/admin/compliance/deletion-requests/1'],
  ['GET', '/admin/compliance/retention'],
  ['POST', '/admin/compliance/retention/purge'],
  ['GET', '/admin/compliance/summary'],
  ['GET', '/admin/mfa/status'],
  ['POST', '/admin/mfa/enroll'],
  ['POST', '/admin/mfa/confirm']
];
for (const [method, path] of previouslyBroken) {
  test(`${method} ${path} is mapped`, !!permissionFor({ path, method, body: {} }));
}

console.log('▶ Permission granularity');

test('dictionary read needs content.read', permissionFor({ path: '/admin/dictionary', method: 'GET' }) === 'content.read');
test('dictionary create needs content.edit', permissionFor({ path: '/admin/dictionary', method: 'POST' }) === 'content.edit');
test('dictionary review needs content.publish', permissionFor({ path: '/admin/dictionary/1/review', method: 'PATCH' }) === 'content.publish');
test('retention purge needs system.manage', permissionFor({ path: '/admin/compliance/retention/purge', method: 'POST' }) === 'system.manage');
test('unknown admin path stays unmapped', permissionFor({ path: '/admin/not-a-real-route', method: 'GET' }) === null);

console.log('▶ Reauthentication on destructive admin writes');

test('deletion-request resolve requires reauth', needsReauth({ path: '/admin/compliance/deletion-requests/1', method: 'PATCH' }) === true);
test('retention purge requires reauth', needsReauth({ path: '/admin/compliance/retention/purge', method: 'POST' }) === true);
test('MFA enrol requires reauth', needsReauth({ path: '/admin/mfa/enroll', method: 'POST' }) === true);
test('dictionary read does not require reauth', needsReauth({ path: '/admin/dictionary', method: 'GET' }) === false);

console.log(`\n${passed}/${passed + failed} checks passed`);
if (failed) {
  console.log(`\n❌ ${failed} failure(s)`);
  process.exit(1);
}
