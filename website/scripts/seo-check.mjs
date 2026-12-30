#!/usr/bin/env node
/**
 * SEO check of the built site (dist/). Run after `npm run build`:
 *
 *   npm run seo:check            # prints a report, exits 1 on errors
 *
 * Per page: title, meta description, one H1, canonical, hreflang pair, share
 * image that exists, valid JSON-LD, images with alt text, internal links that
 * lead somewhere. Site-wide: every sitemap URL exists and is indexable, no
 * duplicate titles or descriptions. Errors must be fixed; warnings are advice.
 * Uses no packages, so it runs anywhere Node runs.
 */
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve(process.argv[2] ?? new URL('../dist', import.meta.url).pathname);
const SITE = 'https://getscreenlimit.com';
const errors = [];
const warnings = [];
const err = (page, msg) => errors.push(`${page}: ${msg}`);
const warn = (page, msg) => warnings.push(`${page}: ${msg}`);

if (!fs.existsSync(DIST)) {
  console.error(`No build found at ${DIST}. Run npm run build first.`);
  process.exit(2);
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : e.name.endsWith('.html') ? [p] : [];
  });
}

/** '/nl/blog/x' → the file that serves it, or null. */
function fileFor(urlPath) {
  const clean = decodeURI(urlPath.split('#')[0].split('?')[0]);
  const candidates = [path.join(DIST, clean), path.join(DIST, clean, 'index.html'), path.join(DIST, `${clean}.html`)];
  return candidates.find((f) => fs.existsSync(f) && fs.statSync(f).isFile()) ?? null;
}

const attr = (tag, name) => tag.match(new RegExp(`${name}="([^"]*)"`))?.[1];
const metas = (html, key, val) => [...html.matchAll(/<meta\b[^>]*>/g)].map((m) => m[0]).filter((t) => attr(t, key) === val);
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

// /embed/ is a bare widget for other sites' iframes: noindex, no heading, no share image.
const pages = walk(DIST).filter((f) => !f.includes(`${path.sep}embed${path.sep}`) && !/\/(404|dev)\b/.test(f) && !f.includes(`${path.sep}dev${path.sep}`));
const titles = new Map();
const descriptions = new Map();
const indexable = new Set();

for (const file of pages) {
  const rel = '/' + path.relative(DIST, file).replace(/index\.html$/, '').replace(/\.html$/, '').replace(/\/$/, '');
  const page = rel === '/' ? '/' : rel;
  const html = fs.readFileSync(file, 'utf8');
  const noindex = metas(html, 'name', 'robots').some((t) => /noindex/.test(attr(t, 'content') ?? ''));
  if (!noindex) indexable.add(page);

  const title = decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '');
  if (!title) err(page, 'no <title>');
  else if (title.length > 70) warn(page, `title is ${title.length} characters (search shows about 60)`);
  if (!noindex && title) titles.set(title, [...(titles.get(title) ?? []), page]);

  const desc = decode(attr(metas(html, 'name', 'description')[0] ?? '', 'content') ?? '');
  if (!desc) err(page, 'no meta description');
  else if (!noindex && (desc.length < 70 || desc.length > 170)) warn(page, `meta description is ${desc.length} characters (aim for 110–165)`);
  if (!noindex && desc) descriptions.set(desc, [...(descriptions.get(desc) ?? []), page]);

  const h1s = (html.match(/<h1\b/g) ?? []).length;
  if (h1s !== 1) err(page, `${h1s} <h1> headings, expected 1`);

  if (!noindex) {
    const canonical = [...html.matchAll(/<link\b[^>]*rel="canonical"[^>]*>/g)].map((m) => attr(m[0], 'href'))[0];
    if (!canonical) err(page, 'no canonical link');
    else if (!canonical.startsWith(SITE)) err(page, `canonical points elsewhere: ${canonical}`);
    const langs = [...html.matchAll(/<link\b[^>]*rel="alternate"[^>]*hreflang="([^"]+)"[^>]*>/g)].map((m) => m[1]);
    for (const l of ['en', 'nl', 'x-default']) if (!langs.includes(l)) err(page, `no hreflang="${l}"`);
    for (const m of html.matchAll(/<link\b[^>]*rel="alternate"[^>]*hreflang="[^"]+"[^>]*>/g)) {
      const href = attr(m[0], 'href') ?? '';
      if (href.startsWith(SITE) && !fileFor(href.slice(SITE.length) || '/')) err(page, `hreflang points to a missing page: ${href}`);
    }
  }

  const og = attr(metas(html, 'property', 'og:image')[0] ?? '', 'content');
  if (!og) err(page, 'no og:image');
  else if (og.startsWith(SITE) && !fileFor(og.slice(SITE.length))) err(page, `og:image file missing: ${og}`);

  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const ld = JSON.parse(m[1]);
      // An older program was also called ScreenLimit (src/lib/schema.ts), so the app always goes by its full name.
      for (const item of [ld].flat().filter((x) => x['@type'] === 'SoftwareApplication')) {
        if (item.name !== 'ScreenLimit: Screen Time Guard' || !item.disambiguatingDescription) err(page, 'structured data: the app needs its full name and says which ScreenLimit it is');
      }
    } catch {
      err(page, 'structured data (JSON-LD) does not parse');
    }
  }

  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\balt="/.test(m[0])) warn(page, `image without alt text: ${attr(m[0], 'src')}`);
  }

  for (const m of html.matchAll(/<a\b[^>]*href="([^"]+)"/g)) {
    const href = decode(m[1]);
    if (!href.startsWith('/') || href.startsWith('//') || href.startsWith('/api/')) continue;
    if (!fileFor(href)) err(page, `link to a page that does not exist: ${href}`);
  }
}

// Duplicates only count within one language: /contact and /nl/contact may share a title.
const sameLang = (where) => [where.filter((p) => !p.startsWith('/nl')), where.filter((p) => p.startsWith('/nl'))].filter((g) => g.length > 1);
for (const [title, where] of titles) for (const g of sameLang(where)) warn(g.join(', '), `share the same title "${title}"`);
for (const [, where] of descriptions) for (const g of sameLang(where)) warn(g.join(', '), 'share the same meta description');

const sitemap = fs.existsSync(path.join(DIST, 'sitemap.xml')) ? fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8') : '';
if (!sitemap) err('/sitemap.xml', 'missing');
const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].slice(SITE.length).replace(/\/$/, '') || '/');
for (const loc of listed) {
  if (!fileFor(loc)) err('/sitemap.xml', `lists a page that does not exist: ${loc}`);
  else if (!indexable.has(loc.replace(/\/$/, '') || '/')) err('/sitemap.xml', `lists a page marked noindex: ${loc}`);
}
for (const p of indexable) if (!listed.includes(p)) warn(p, 'indexable but not in the sitemap');

console.log(`SEO check: ${pages.length} pages, ${listed.length} in the sitemap`);
console.log(`\n${errors.length} errors`);
for (const e of errors) console.log(`  ✗ ${e}`);
console.log(`\n${warnings.length} warnings`);
for (const w of warnings) console.log(`  • ${w}`);
process.exit(errors.length ? 1 : 0);
