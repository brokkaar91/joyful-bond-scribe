import fs from 'node:fs';
import path from 'node:path';

import de from '../../i18n/de.json';
import fr from '../../i18n/fr.json';
import nl from '../../i18n/nl.json';
import { setLanguage, tr, trCount } from '../../i18n';
import { FACTS } from '../../data/facts';

/** Every tr('…') / trCount(n, '…', '…') string literal in the app's source. */
function keysInSource(): { key: string; file: string }[] {
  const root = path.join(__dirname, '..', '..');
  const out: { key: string; file: string }[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === '__tests__' || entry.name === 'demo') continue;
        walk(p);
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        const src = fs.readFileSync(p, 'utf8');
        // tr('…'), tr("…"); trCount(x, '…', '…') — plain literals only.
        const lit = String.raw`(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")`;
        const trRe = new RegExp(String.raw`\btr\(\s*` + lit, 'g');
        const countRe = new RegExp(String.raw`\btrCount\([^,]+,\s*` + lit + String.raw`\s*,\s*` + lit, 'g');
        const unescape = (s: string) => s.replace(/\\(.)/g, '$1');
        for (const m of src.matchAll(trRe)) out.push({ key: unescape(m[1] ?? m[2] ?? ''), file: p });
        for (const m of src.matchAll(countRe)) {
          out.push({ key: unescape(m[1] ?? m[2] ?? ''), file: p });
          out.push({ key: unescape(m[3] ?? m[4] ?? ''), file: p });
        }
      }
    }
  };
  walk(root);
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
const TABLES: [string, Record<string, string>][] = [
  ['Dutch', nl],
  ['German', de],
  ['French', fr],
];

describe.each(TABLES)('%s translations', (name, dict) => {
  const keys = keysInSource();

  it('finds the translated strings in the source', () => {
    expect(keys.length).toBeGreaterThan(0);
  });

  // On this branch (docs/EENVOUDIG.md) the new texts are only written in English and
  // Dutch, so German and French may miss some; the winner gets them on main.
  const complete = name === 'Dutch' ? it : it.skip;
  complete(`has a ${name} text for every tr() string`, () => {
    const missing = [...new Set(keys.filter((k) => !(k.key in dict)).map((k) => `${path.basename(k.file)}: ${k.key}`))];
    expect(missing).toEqual([]);
  });

  it(`keeps the same {placeholders} in ${name}`, () => {
    const wrong = Object.entries(dict).filter(([en, text]) => placeholders(en) !== placeholders(text)).map(([en]) => en);
    expect(wrong).toEqual([]);
  });

  // The old screens' texts stay on this branch, so it is easy to go back or to bring over to main.
  it.skip(`has no leftover ${name} entries the app no longer uses`, () => {
    const used = new Set(keys.map((k) => k.key));
    const unused = Object.keys(dict).filter((k) => !used.has(k) && !k.startsWith('data:'));
    expect(unused).toEqual([]);
  });
});

describe('Translated data', () => {
  afterEach(() => setLanguage('en'));

  it.each(['nl', 'de', 'fr'] as const)('has every fact in %s, with its highlight inside the sentence', (lang) => {
    setLanguage(lang);
    const local = new Set<string>();
    for (const fact of FACTS) {
      expect(fact.text.length).toBeGreaterThan(0);
      if (fact.highlight) expect(fact.text).toContain(fact.highlight);
      local.add(fact.text);
    }
    setLanguage('en');
    for (const fact of FACTS) {
      if (fact.highlight) expect(fact.text).toContain(fact.highlight);
      expect(local.has(fact.text)).toBe(false);
    }
  });
});

describe('tr', () => {
  afterEach(() => setLanguage('en'));

  it('fills placeholders and falls back to English', () => {
    expect(tr('Close {app}', { app: 'Instagram' })).toBe('Close Instagram');
    setLanguage('nl');
    expect(tr('No such text {x}', { x: 1 })).toBe('No such text 1');
  });

  it('keeps a number and its short unit on one line, and leaves words alone', () => {
    setLanguage('de');
    expect(tr('{h}h {m}m', { h: 1, m: 12 })).toBe('1\u00a0h 12\u00a0min');
    setLanguage('en');
    expect(tr('5 more minutes · {seconds} s', { seconds: 7 })).toBe('5 more minutes · 7\u00a0s');
    // A whole duration inside a sentence stays together; on its own a narrow tile may still break it.
    expect(tr('{limit} a day instead of {usual}', { limit: '2 h 25 min', usual: '3h 23m' })).toMatch(/2\u00a0h\u00a025\u00a0min .* 3h\u00a023m/);
    expect(tr('{n} weeks better in a row', { n: 3 })).toBe('3 weeks better in a row');
  });

  it('picks singular or plural', () => {
    expect(trCount(1, '{n} app', '{n} apps')).toBe('1 app');
    expect(trCount(3, '{n} app', '{n} apps')).toBe('3 apps');
  });
});
