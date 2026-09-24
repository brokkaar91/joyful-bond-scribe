import fs from 'node:fs';
import path from 'node:path';

import nl from '../../i18n/nl.json';
import { setLanguage, tr, trCount, trData } from '../../i18n';
import { FACTS } from '../../data/facts';
import { GOALS } from '../../data/goals';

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
const dict = nl as Record<string, string>;

describe('Dutch translations', () => {
  const keys = keysInSource();

  it('finds the translated strings in the source', () => {
    expect(keys.length).toBeGreaterThan(0);
  });

  it('has a Dutch text for every tr() string', () => {
    const missing = [...new Set(keys.filter((k) => !(k.key in dict)).map((k) => `${path.basename(k.file)}: ${k.key}`))];
    expect(missing).toEqual([]);
  });

  it('keeps the same {placeholders} in Dutch', () => {
    const wrong = Object.entries(dict).filter(([en, nlText]) => placeholders(en) !== placeholders(nlText)).map(([en]) => en);
    expect(wrong).toEqual([]);
  });

  it('has no leftover Dutch entries the app no longer uses', () => {
    const used = new Set(keys.map((k) => k.key));
    const unused = Object.keys(dict).filter((k) => !used.has(k) && !k.startsWith('data:'));
    expect(unused).toEqual([]);
  });
});

describe('Dutch data', () => {
  afterEach(() => setLanguage('en'));

  it('has every goal idea in Dutch (they are stored in English)', () => {
    const missing = GOALS.flatMap((g) => g.minis).filter((m) => !(`data:${m}` in dict));
    expect(missing).toEqual([]);
  });

  it('has only data entries that are still in use', () => {
    const minis = new Set(GOALS.flatMap((g) => g.minis));
    const stale = Object.keys(dict).filter((k) => k.startsWith('data:') && !minis.has(k.slice(5)));
    expect(stale).toEqual([]);
  });

  it('has every fact in Dutch, with its highlight inside the sentence', () => {
    setLanguage('nl');
    for (const fact of FACTS) {
      expect(fact.text.length).toBeGreaterThan(0);
      if (fact.highlight) expect(fact.text).toContain(fact.highlight);
    }
    setLanguage('en');
    for (const fact of FACTS) if (fact.highlight) expect(fact.text).toContain(fact.highlight);
  });

  it('shows a stored goal idea in the app language', () => {
    expect(trData('Read 2 pages')).toBe('Read 2 pages');
    setLanguage('nl');
    expect(trData('Read 2 pages')).toBe('2 bladzijden lezen');
  });
});

describe('tr', () => {
  afterEach(() => setLanguage('en'));

  it('fills placeholders and falls back to English', () => {
    expect(tr('Close {app}', { app: 'Instagram' })).toBe('Close Instagram');
    setLanguage('nl');
    expect(tr('No such text {x}', { x: 1 })).toBe('No such text 1');
  });

  it('picks singular or plural', () => {
    expect(trCount(1, '{n} app', '{n} apps')).toBe('1 app');
    expect(trCount(3, '{n} app', '{n} apps')).toBe('3 apps');
  });
});
