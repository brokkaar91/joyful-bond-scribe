/**
 * The blog's quality bar, checked on every `npm test` (BLOG.md explains it).
 * The daily writing task runs this before it publishes: a failing test means
 * the article does not go online.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

const ROOT = new URL('../src/content/blog/', import.meta.url).pathname;
const PLAN = JSON.parse(fs.readFileSync(new URL('../blog-plan.json', import.meta.url), 'utf8'));
const PAGES = new URL('../src/pages/', import.meta.url).pathname;

function read(lang) {
  const dir = path.join(ROOT, lang);
  if (!fs.existsSync(dir)) return new Map();
  return new Map(
    fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.md'))
      .map((f) => {
        const raw = fs.readFileSync(path.join(dir, f), 'utf8');
        const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
        assert.ok(m, `${lang}/${f}: no frontmatter`);
        return [f.replace(/\.md$/, ''), { data: parse(m[1]), body: m[2] }];
      }),
  );
}

const en = read('en');
const nl = read('nl');
const words = (s) => s.replace(/[#>*_`|\-]/g, ' ').split(/\s+/).filter(Boolean).length;

/** Is this site path a real page? Blog links must point to an article in the same language. */
function pageExists(href, lang) {
  const clean = href.split('#')[0].split('?')[0].replace(/\/$/, '') || '/';
  const blog = clean.match(/^(\/nl)?\/blog\/([^/]+)$/);
  if (blog) return (blog[1] ? nl : en).has(blog[2]) && (blog[1] ? 'nl' : 'en') === lang;
  const rel = clean === '/' ? 'index' : clean.slice(1);
  const seoRel = rel.replace(/^nl\//, '');
  if (fs.existsSync(new URL(`../src/content/pages/${lang}/${seoRel}.md`, import.meta.url))) return true;
  return [`${rel}.astro`, `${rel}/index.astro`, `${rel}.xml.ts`].some((f) => fs.existsSync(path.join(PAGES, f))) || /^\/(nl\/)?help\/[a-z-]+$/.test(clean);
}

test('every article exists in English and Dutch, with the same date and cluster', () => {
  for (const slug of new Set([...en.keys(), ...nl.keys()])) {
    assert.ok(en.has(slug), `${slug}: English version missing`);
    assert.ok(nl.has(slug), `${slug}: Dutch version missing`);
    assert.equal(String(en.get(slug).data.published), String(nl.get(slug).data.published), `${slug}: different dates`);
    assert.equal(en.get(slug).data.cluster, nl.get(slug).data.cluster, `${slug}: different clusters`);
  }
});

for (const [lang, posts] of [['en', en], ['nl', nl]]) {
  for (const [slug, { data, body }] of posts) {
    test(`${lang}/${slug} meets the quality bar`, () => {
      assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, 'slug: lowercase words joined by hyphens');
      assert.ok(slug.length <= 60, 'slug: at most 60 characters');
      assert.ok(data.title.length <= 70, 'title: at most 70 characters');
      assert.ok(data.description.length >= 110 && data.description.length <= 165, 'description: 110–165 characters');

      const n = words(body);
      assert.ok(n >= 1000, `body: ${n} words, at least 1000 needed`);
      assert.ok((body.match(/^## /gm) ?? []).length >= 3, 'body: at least three ## sections');

      const urls = data.sources.map((s) => s.url);
      assert.ok(urls.length >= 4, 'sources: at least four');
      assert.equal(new Set(urls).size, urls.length, 'sources: no duplicates');
      for (const u of urls) assert.match(u, /^https:\/\//, `source not https: ${u}`);

      // Inline citations: the text must link to its sources, not only list them.
      const external = [...body.matchAll(/\]\((https:\/\/[^)\s]+)\)/g)].map((m) => m[1]);
      assert.ok(external.length >= 3, 'body: link at least three claims to their source');

      const internal = [...body.matchAll(/\]\((\/[^)\s]*)\)/g)].map((m) => m[1]);
      assert.ok(internal.length >= 1, 'body: at least one link to another page on getscreenlimit.com');
      for (const href of internal) assert.ok(pageExists(href, lang), `internal link goes nowhere: ${href}`);

      // Features that are not in this version of the app, and unfinished text.
      for (const banned of [/think first/i, /detox together/i, /feed ?(filter|block)/i, /Doomscroll[ -]limi(t|et)\b/, /\[(todo|tk|check|placeholder)[^\]]*\]/i, /lorem ipsum/i]) {
        assert.doesNotMatch(body + JSON.stringify(data), banned, `contains ${banned}`);
      }
      if (lang === 'nl') {
        const dutch = (body.match(/\b(het|een|niet|je|dat)\b/gi) ?? []).length;
        assert.ok(dutch > n / 20, 'body: does not read as Dutch');
      }

      const planned = [...PLAN.topics, ...(PLAN.comparisons ?? [])].find((t) => t.slug === slug);
      assert.ok(planned, 'blog-plan.json: add this slug');
      assert.equal(planned.status, 'published', 'blog-plan.json: set status to "published"');
    });
  }
}

test('the content plan has unique slugs and known statuses', () => {
  const all = [...PLAN.topics, ...(PLAN.comparisons ?? [])];
  const slugs = all.map((t) => t.slug);
  assert.equal(new Set(slugs).size, slugs.length, 'duplicate slug in blog-plan.json');
  for (const t of all) assert.ok(['todo', 'published', 'skipped'].includes(t.status), `${t.slug}: unknown status ${t.status}`);
});
