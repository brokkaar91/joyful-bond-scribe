/**
 * The quality bar for SEO pages (src/content/pages, see BLOG.md section 8), checked on
 * every `npm test`. A failing test means the page does not go online.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

const ROOT = new URL('../src/content/pages/', import.meta.url).pathname;
const BLOG = new URL('../src/content/blog/', import.meta.url).pathname;
const PAGES = new URL('../src/pages/', import.meta.url).pathname;
const PUBLIC = new URL('../public/', import.meta.url).pathname;
const MIN_WORDS = { landing: 450, feature: 350, compare: 800, tool: 300 };

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : []));
}

function read(lang) {
  const base = path.join(ROOT, lang);
  return new Map(
    walk(base).map((file) => {
      const raw = fs.readFileSync(file, 'utf8');
      const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
      assert.ok(m, `${file}: no frontmatter`);
      return [path.relative(base, file).replace(/\.md$/, ''), { data: parse(m[1]), body: m[2] }];
    }),
  );
}

const en = read('en');
const nl = read('nl');
const words = (s) => s.replace(/[#>*_`|\-]/g, ' ').split(/\s+/).filter(Boolean).length;
const blogExists = (lang, slug) => fs.existsSync(path.join(BLOG, lang, `${slug}.md`));

/** Is this site path a real page in this language? */
function exists(href, lang) {
  const clean = (href.split('#')[0].split('?')[0].replace(/\/$/, '') || '/').replace(/^\/nl(?=\/|$)/, '') || '/';
  const blog = clean.match(/^\/blog\/(.+)$/);
  if (blog) return blogExists(lang, blog[1]);
  const slug = clean.slice(1);
  if ((lang === 'nl' ? nl : en).has(slug)) return true;
  if (/\.[a-z]+$/.test(slug)) return fs.existsSync(path.join(PUBLIC, slug));
  const rel = clean === '/' ? 'index' : slug;
  return [`${rel}.astro`, `${rel}/index.astro`].some((f) => fs.existsSync(path.join(PAGES, f))) || /^\/help\/[a-z-]+$/.test(clean);
}

test('every SEO page exists in English and Dutch, of the same kind', () => {
  for (const slug of new Set([...en.keys(), ...nl.keys()])) {
    assert.ok(en.has(slug), `${slug}: English version missing`);
    assert.ok(nl.has(slug), `${slug}: Dutch version missing`);
    assert.equal(en.get(slug).data.kind, nl.get(slug).data.kind, `${slug}: different kinds`);
  }
});

test('SEO pages never take the address of a page that already exists', () => {
  for (const slug of en.keys()) {
    for (const f of [`${slug}.astro`, `${slug}/index.astro`]) assert.ok(!fs.existsSync(path.join(PAGES, f)), `${slug} clashes with src/pages/${f}`);
  }
});

for (const [lang, pages] of [['en', en], ['nl', nl]]) {
  for (const [slug, { data, body }] of pages) {
    test(`${lang}/${slug} meets the quality bar`, () => {
      assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)?$/, 'path: lowercase words joined by hyphens, at most one folder');
      assert.ok(data.title.length <= 65, `title: ${data.title.length} characters, at most 65`);
      assert.ok(data.description.length >= 110 && data.description.length <= 165, 'description: 110–165 characters');
      assert.ok(data.h1 && data.lead && data.keyword, 'h1, lead and keyword are required');
      assert.ok(['landing', 'feature', 'compare', 'tool'].includes(data.kind), `unknown kind ${data.kind}`);
      assert.ok(!Number.isNaN(new Date(data.updated).getTime()), 'updated: a date');

      const n = words(body);
      assert.ok(n >= MIN_WORDS[data.kind], `body: ${n} words, at least ${MIN_WORDS[data.kind]} for a ${data.kind} page`);
      assert.ok((body.match(/^## /gm) ?? []).length >= 2, 'body: at least two ## sections');
      assert.ok((data.faq ?? []).length >= 3, 'faq: at least three questions');

      const internal = [...body.matchAll(/\]\((\/[^)\s]*)\)/g)].map((m) => m[1]);
      assert.ok(internal.length >= 2, 'body: at least two links to other pages on the site');
      for (const href of [...internal, ...(data.related ?? [])]) assert.ok(exists(href, lang), `link goes nowhere: ${href}`);

      if (data.kind === 'compare') {
        assert.ok(data.checked, 'compare: "checked" date required');
        assert.ok((data.sources ?? []).length >= 2, 'compare: at least two sources (the other app\'s own pages)');
        assert.match(body, /^\|.+\|$/m, 'compare: needs a comparison table');
      }
      for (const banned of [/think first/i, /detox together/i, /feed ?(filter|block)/i, /Doomscroll[ -]limi(t|et)\b/, /\[(todo|tk|check|placeholder)[^\]]*\]/i, /lorem ipsum/i]) {
        assert.doesNotMatch(body + JSON.stringify(data), banned, `contains ${banned}`);
      }
      if (lang === 'nl') {
        const dutch = (body.match(/\b(het|een|niet|je|dat)\b/gi) ?? []).length;
        assert.ok(dutch > n / 20, 'body: does not read as Dutch');
      }
    });
  }
}
