#!/usr/bin/env node
'use strict';
import fs from 'node:fs';
import path from 'node:path';
import { MARKETING_HOST } from './site-map.mjs';

const root = process.cwd();
const site = MARKETING_HOST;
const indexable = ['explore.html'];
const noindex = ['learn.html', 'roadmap.html', 'practice.html', 'placement.html', 'lesson.html', 'talk.html'];
let failed = 0;
const test = (name, ok) => {
  console.log(`${ok ? '✅' : '❌'} ${name}`);
  if (!ok) failed++;
};
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const sitemap = read('sitemap.xml');
const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
const redirects = read('netlify.toml');

test('sitemap has a valid urlset root', /^<\?xml[^>]+>\s*<urlset\b/.test(sitemap));
const PUBLIC_PAGES = [
  '/', '/explore.html', '/dictionary.html', '/adventures.html', '/parents.html', '/pricing.html',
  '/about.html', '/faq.html', '/contact.html', '/compliance.html', '/privacy.html',
  '/terms.html', '/cookie-policy.html', '/refund-policy.html'
];
const robots = read('robots.txt');
const disallowed = [...robots.matchAll(/Disallow: (\S+)/g)].map(m => m[1]);

test('sitemap lists only the intended public pages', locations.every(loc => PUBLIC_PAGES.includes(new URL(loc).pathname)));
test('sitemap covers every intended public page', PUBLIC_PAGES.every(p => locations.includes(`${site}${p === '/' ? '/' : p}`)));
test('sitemap lists the canonical root now that it no longer redirects', locations.includes(`${site}/`) && !/from = "\/"[\s\S]{0,80}?to = "https?:/.test(redirects));
test('sitemap excludes robots-disallowed paths', locations.every(loc => {
  const p = new URL(loc).pathname;
  return !disallowed.some(d => p === d || p === `${d}.html` || p.startsWith(`${d}/`));
}));
test('sitemap excludes noindex pages', locations.every(loc => {
  const p = new URL(loc).pathname;
  const file = p === '/' ? 'index.html' : p.replace(/^\//, '');
  return !/noindex/i.test(read(file));
}));
test('sitemap excludes private or personalised pages', noindex.every(page => !locations.includes(`${site}/${page}`)));
test('sitemap excludes generic lesson shell', !locations.includes(`${site}/lesson.html`));
test('sitemap page has an absolute self canonical', read('explore.html').includes(`<link rel="canonical" href="${site}/explore.html">`));
test('sitemap does not contain an explicit redirect source', !locations.some(url => redirects.includes(`from = "${new URL(url).pathname}"`)));

const titles = new Set();
const descriptions = new Set();
for (const page of [...indexable, ...noindex]) {
  const html = read(page);
  const title = html.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim();
  const description = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i)?.[1]?.trim();
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] || '';
  test(`${page} has exactly one title`, Boolean(title) && (head.match(/<title>/gi)?.length || 0) === 1);
  test(`${page} has exactly one description`, Boolean(description) && (html.match(/<meta\s+name=["']description["']/gi)?.length || 0) === 1);
  test(`${page} title is unique in the reviewed set`, Boolean(title) && !titles.has(title));
  test(`${page} description is unique in the reviewed set`, Boolean(description) && !descriptions.has(description));
  titles.add(title); descriptions.add(description);
}
for (const page of noindex) test(`${page} is noindex`, /<meta\s+name=["']robots["']\s+content=["'][^"']*noindex/i.test(read(page)));

const faviconFiles = fs.readdirSync(root);
for (const page of fs.readdirSync(root).filter(file => file.endsWith('.html'))) {
  const html = read(page);
  for (const match of html.matchAll(/<link\b[^>]*\brel=["']icon["'][^>]*\bhref=["']([^"']+)["'][^>]*>/gi)) {
    const ref = match[1];
    test(`${page} favicon exists with exact casing`, !ref.includes('..') && fs.existsSync(path.join(root, ref)) && faviconFiles.includes(ref));
  }
}
test('worksheets no longer uses the missing mascot favicon', !read('worksheets.html').includes('assets/mascot/hanpan.png'));
console.log(`\n${failed ? `❌ ${failed} launch SEO check(s) failed` : '✅ launch SEO checks passed'}`);
process.exit(failed ? 1 : 0);
