import fs from 'node:fs';
import path from 'node:path';

import raw from '../../data/manual.json';
import {
  manualArticle,
  manualArticles,
  manualChapters,
  neighbours,
  normalise,
  searchManual,
  spotArticle,
  type HelpSpot,
} from '../../data/manual';
import { COOLDOWN_STEPS_MIN, EARLY_OPEN_MIN, EMERGENCY_OPEN_MIN, EMERGENCY_PER_WEEK } from '../hardBlock';
import { FREE_APPS } from '../premium';
import { INVITE_ACTIVE_DAYS } from '../invites';
import { AFTER_CHOICES, DEFAULT_DOOMSCROLL, NIGHT_AFTER_CHOICES } from '../doomscroll';
import { FEATURES, SITE_GUARD_ENABLED } from '../../config/features';
import { INVITES_ENABLED } from '../../config/billing';

const SRC = path.join(__dirname, '..', '..');
const APP = path.join(SRC, 'app');

/** Every string in the manual, with where it sits. */
function texts(): { where: string; en: string; nl: string }[] {
  const out: { where: string; en: string; nl: string }[] = [];
  const add = (where: string, t: { en: string; nl: string }) => out.push({ where, en: t.en, nl: t.nl });
  for (const c of raw.chapters) {
    add(`${c.id} title`, c.title);
    add(`${c.id} sub`, c.sub);
    for (const a of c.articles) {
      const at = `${c.id}/${a.id}`;
      add(`${at} title`, a.title);
      add(`${at} intro`, a.intro);
      a.steps.forEach((s, i) => {
        add(`${at} step ${i + 1} title`, s.title);
        add(`${at} step ${i + 1} text`, s.text);
      });
      a.tips.forEach((t, i) => add(`${at} tip ${i + 1}`, t));
      if ('try' in a && a.try) add(`${at} try`, a.try.label);
    }
  }
  return out;
}

/** "chapter/article" for every article of a module this build ships without. */
function offArticles(): string[] {
  const off = (item: object) => 'module' in item && raw.off.includes(item.module as string);
  return raw.chapters.flatMap((c) => c.articles.filter((a) => off(c) || off(a)).map((a) => `${c.id}/${a.id}`));
}

/** Does an app route like "/blocks?tab=websites" have a screen file? */
function routeExists(route: string): boolean {
  const clean = route.split('?')[0]!.replace(/^\//, '');
  const candidates = [
    `${clean}.tsx`,
    `${clean}/index.tsx`,
    `(tabs)/${clean}.tsx`,
  ];
  return candidates.some((c) => fs.existsSync(path.join(APP, c)));
}

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : sourceFiles(p);
    return /\.tsx?$/.test(e.name) ? [p] : [];
  });
}

describe('the manual', () => {
  it('leaves out exactly the modules this build ships without', () => {
    const on: Record<string, boolean> = { ...FEATURES, siteGuard: SITE_GUARD_ENABLED, invites: INVITES_ENABLED };
    const mod = (item: object) => ('module' in item ? (item.module as string) : undefined);
    const tagged = new Set(
      raw.chapters
        .flatMap((c) => [mod(c), ...c.articles.flatMap((a) => [mod(a), ...a.steps.map(mod)])])
        .filter((m): m is string => !!m),
    );
    for (const m of tagged) expect(m in on).toBe(true);
    expect([...tagged].filter((m) => !on[m]).sort()).toEqual([...raw.off].sort());
    const shown = manualArticles('en').map((a) => a.key);
    for (const key of offArticles()) expect(shown).not.toContain(key);
  });

  it('has every text in English and Dutch, without leftover placeholders', () => {
    const bad = texts().filter((t) => !t.en?.trim() || !t.nl?.trim() || /[{}]/.test(t.en + t.nl));
    expect(bad.map((t) => t.where)).toEqual([]);
  });

  it('has everything this build ships in German and French too', () => {
    const off = (item: object) => 'module' in item && raw.off.includes(item.module as string);
    const missing: string[] = [];
    const check = (where: string, text: object) => {
      const t = text as { de?: string; fr?: string };
      if (!t.de?.trim() || !t.fr?.trim() || /[{}]/.test((t.de ?? '') + (t.fr ?? ''))) missing.push(where);
    };
    for (const c of raw.chapters) {
      if (off(c)) continue;
      check(`${c.id} title`, c.title);
      check(`${c.id} sub`, c.sub);
      for (const a of c.articles) {
        if (off(a)) continue;
        const at = `${c.id}/${a.id}`;
        check(`${at} title`, a.title);
        check(`${at} intro`, a.intro);
        a.steps.forEach((st, i) => {
          if (off(st)) return;
          check(`${at} step ${i + 1} title`, st.title);
          check(`${at} step ${i + 1} text`, st.text);
        });
        a.tips.forEach((t, i) => check(`${at} tip ${i + 1}`, t));
        if ('try' in a && a.try) check(`${at} try`, a.try.label);
      }
    }
    expect(missing).toEqual([]);
  });

  it('has unique chapter and article ids, and at least two steps per article', () => {
    const chapters = raw.chapters.map((c) => c.id);
    expect(new Set(chapters).size).toBe(chapters.length);
    for (const c of raw.chapters) {
      const ids = c.articles.map((a) => a.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const a of c.articles) expect(a.steps.length).toBeGreaterThanOrEqual(2);
    }
    // Also with the steps of switched-off modules left out.
    for (const a of manualArticles('en')) expect(a.steps.length).toBeGreaterThanOrEqual(2);
  });

  it('only sends "Try it" buttons to screens that exist', () => {
    const missing = manualArticles('en')
      .filter((a) => a.try && !routeExists(a.try.route))
      .map((a) => `${a.key} → ${a.try!.route}`);
    expect(missing).toEqual([]);
  });

  it('only uses icons the app has', () => {
    const icon = fs.readFileSync(path.join(SRC, 'components', 'Icon.tsx'), 'utf8');
    for (const c of manualChapters('en')) expect(icon).toContain(`case '${c.icon}':`);
  });

  it('has an article for every (?) on a screen', () => {
    const used = new Set<string>();
    for (const f of sourceFiles(SRC)) {
      const src = fs.readFileSync(f, 'utf8');
      for (const m of src.matchAll(/\b(?:help|spot)="(\w+)"/g)) used.add(m[1]!);
    }
    expect(used.size).toBeGreaterThan(10);
    const offSpots = new Set(Object.entries(raw.spots).filter(([, key]) => offArticles().includes(key)).map(([spot]) => spot));
    for (const spot of used) {
      // A screen of a module that is off is never reached, so neither is its (?).
      if (offSpots.has(spot)) continue;
      expect(spotArticle(spot as HelpSpot, 'en')).not.toBeNull();
      expect(spotArticle(spot as HelpSpot, 'nl')).not.toBeNull();
    }
    for (const key of Object.values(raw.spots)) if (!offArticles().includes(key)) expect(manualArticle(key, 'en')).not.toBeNull();
  });

  it('runs as one tutorial from the first article to the last', () => {
    const all = manualArticles('en');
    expect(all.length).toBeGreaterThan(20);
    expect(neighbours(all[0]!.key, 'en').prev).toBeNull();
    expect(neighbours(all[0]!.key, 'en').next?.key).toBe(all[1]!.key);
    expect(neighbours(all[all.length - 1]!.key, 'en').next).toBeNull();
    expect(neighbours('nope/nothing', 'en')).toEqual({ prev: null, next: null });
  });

  it('gives the article in the language asked for', () => {
    expect(manualArticle('help/battery', 'en')?.title).toBe('Pauses stop after a while');
    expect(manualArticle('help/battery', 'nl')?.title).toBe('Pauzes stoppen na een tijdje');
    expect(manualArticle('help/battery', 'de')?.title).toBe('Pausen hören nach einer Weile auf');
    expect(manualArticle('help/battery', 'fr')?.title).toBe('Les pauses s’arrêtent au bout d’un moment');
  });
});

describe('searching the manual', () => {
  it('finds by title first, in either language', () => {
    expect(searchManual('samsung', 'en')[0]?.key).toBe('help/battery');
    expect(searchManual('blokkade', 'nl')[0]?.key).toBe('help/unexpected');
    expect(searchManual('strict mode', 'en')[0]?.key).toBe('blocks/strict');
  });

  it('needs every word, ignores case, accents and curly quotes', () => {
    expect(searchManual('', 'en')).toEqual([]);
    expect(searchManual('   ', 'en')).toEqual([]);
    expect(searchManual('zzzz samsung', 'en')).toEqual([]);
    expect(searchManual('DOOMSCROLL', 'en').map((a) => a.key)).toContain('doomscroll/how');
    expect(searchManual('doesnt', 'en').map((a) => a.key)).toContain('help/nopause');
    expect(normalise('Café “Don’t”')).toBe('cafe  dont ');
  });
});

describe('the manual matches the app', () => {
  const en = JSON.stringify(raw);
  it('says what is free: one app, with nothing cut short', () => {
    expect(en).toContain(`Free: ${FREE_APPS} app of your choice, with its pause, App limit, Scroll limit, blocks and Focus.`);
    // Halves that existed before 2026-12-23.
    expect(en).not.toMatch(/Free: 1 block|Free up to \d+ minutes|Premium: (your own|choose your)/);
  });

  it('states the strict-mode waits and emergency opens', () => {
    expect(en).toContain(`${COOLDOWN_STEPS_MIN[0]}, then ${COOLDOWN_STEPS_MIN[1]}, then ${COOLDOWN_STEPS_MIN[2]} minutes`);
    expect(en).toContain(`Then it opens for ${EARLY_OPEN_MIN} minutes`);
    expect(en).toContain(`right away for ${EMERGENCY_OPEN_MIN} minutes, ${EMERGENCY_PER_WEEK} times a week`);
  });

  it('states the doomscroll defaults and choices', () => {
    expect(en).toContain(`after ${DEFAULT_DOOMSCROLL.afterMin} minutes of scrolling`);
    expect(en).toContain(`From ${DEFAULT_DOOMSCROLL.nightFrom}:00, after ${DEFAULT_DOOMSCROLL.nightAfterMin} minutes`);
    expect(en).toContain(`During the day: ${AFTER_CHOICES.slice(0, -1).join(', ')} or ${AFTER_CHOICES[AFTER_CHOICES.length - 1]} minutes`);
    expect(en).toContain(`Late in the evening: ${NIGHT_AFTER_CHOICES.slice(0, -1).join(', ')} or ${NIGHT_AFTER_CHOICES[NIGHT_AFTER_CHOICES.length - 1]}`);
  });

  it('states when an invited friend counts', () => {
    expect(en).toContain(`After ${INVITE_ACTIVE_DAYS} days of using it`);
  });
});
