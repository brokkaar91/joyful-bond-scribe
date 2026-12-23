import raw from '../../data/manual.json';
import { manualArticles, manualChapters, manualFor } from '../../data/manual';
import { PHONE_MANUAL as IPHONE } from '../../data/manualPhone.ios';
import { DEFAULT_SCROLL_MIN } from '../../config/scroll.ios';
import { MAX_SITES } from '../iphonePlan';
import { NIGHT_AFTER_CHOICES } from '../doomscroll';
import de from '../../i18n/de.json';
import fr from '../../i18n/fr.json';
import nl from '../../i18n/nl.json';

type Lang = 'en' | 'nl' | 'de' | 'fr';
const LANGS: Lang[] = ['en', 'nl', 'de', 'fr'];
type Said = Record<Lang, string>;

const iphone = manualFor(IPHONE);
/** Every line someone with an iPhone can read, with where it stands. */
const lines = iphone.chapters.flatMap((c) => [
  { at: `${c.id} title`, text: c.title },
  { at: `${c.id} sub`, text: c.sub },
  ...c.articles.flatMap((a) => [
    { at: `${c.id}/${a.id} title`, text: a.title },
    { at: `${c.id}/${a.id} intro`, text: a.intro },
    ...a.steps.flatMap((s, i) => [
      { at: `${c.id}/${a.id} step ${i + 1} title`, text: s.title },
      { at: `${c.id}/${a.id} step ${i + 1}`, text: s.text },
    ]),
    ...a.tips.map((text, i) => ({ at: `${c.id}/${a.id} tip ${i + 1}`, text })),
  ]),
]);
const article = (key: string) => iphone.chapters.flatMap((c) => c.articles.map((a) => ({ ...a, key: `${c.id}/${a.id}` }))).find((a) => a.key === key)!;

describe('the manual on an iPhone', () => {
  it('leaves the Android manual exactly as it was', () => {
    const plain = manualFor({ hide: [], texts: {} }).chapters;
    for (const l of LANGS) {
      const shown = manualChapters(l).flatMap((c) => [c.title, c.sub, ...c.articles.flatMap((a) => [a.title, a.intro, ...a.steps.flatMap((s) => [s.title, s.text]), ...a.tips])]);
      const written = plain.flatMap((c) => [c.title, c.sub, ...c.articles.flatMap((a) => [a.title, a.intro, ...a.steps.flatMap((s) => [s.title, s.text]), ...a.tips])]);
      expect(shown).toEqual(written.map((text) => (text as Said)[l]));
      expect(shown.join()).not.toContain('iPhone');
    }
    expect(manualArticles('en').map((a) => a.key)).toContain('help/battery');
  });

  it('only replaces and hides what is in the manual', () => {
    const known = new Set<string>();
    const keys = new Set<string>();
    for (const c of raw.chapters) {
      known.add(c.title.en).add(c.sub.en);
      for (const a of c.articles) {
        keys.add(`${c.id}/${a.id}`);
        known.add(a.title.en).add(a.intro.en);
        a.steps.forEach((s) => known.add(s.title.en).add(s.text.en));
        a.tips.forEach((t) => known.add(t.en));
      }
    }
    expect(Object.keys(IPHONE.texts).filter((k) => !known.has(k))).toEqual([]);
    expect(IPHONE.hide.filter((k) => !keys.has(k))).toEqual([]);
  });

  it('says it in all four languages', () => {
    const missing = Object.entries(IPHONE.texts).flatMap(([k, text]) => (text ? LANGS.filter((l) => !text[l].trim()).map((l) => `${l}: ${k}`) : []));
    expect(missing).toEqual([]);
  });

  it('has nothing left that only Android has', () => {
    const android =
      /android|google|play store|chrome|samsung|widget|device admin|usage access|nutzungszugriff|toegang tot gebruik|accès à l’utilisation|which app you open|welke app je opent|welche app du öffnest|quelle app tu ouvres|home screen|startscherm|startbildschirm|écran d’accueil|alarm goes off|scroll meter|scrollmeter/i;
    const left = lines.flatMap(({ at, text }) => LANGS.filter((l) => android.test((text as Said)[l] ?? '')).map((l) => `${at} (${l}): ${(text as Said)[l]}`));
    expect(left).toEqual([]);
  });

  it('keeps at least two steps in every article', () => {
    for (const c of iphone.chapters) for (const a of c.articles) expect(a.steps.length).toBeGreaterThanOrEqual(2);
  });

  it('names the numbers an iPhone has', () => {
    const others = NIGHT_AFTER_CHOICES.filter((m) => m !== DEFAULT_SCROLL_MIN);
    for (const l of LANGS) {
      const scroll = article('doomscroll/how').steps.map((s) => (s.text as Said)[l]);
      expect(scroll[0]).toContain(`${DEFAULT_SCROLL_MIN} `);
      expect(scroll[1]).toContain(`${DEFAULT_SCROLL_MIN} `);
      for (const m of others) expect(scroll[1]).toContain(String(m));
      expect((article('doomscroll/settings').tips[0] as Said)[l]).toContain(`${DEFAULT_SCROLL_MIN} `);
      expect((article('pause/how').steps[3]!.text as Said)[l]).toContain(`${DEFAULT_SCROLL_MIN} `);
      expect((article('websites/list').steps[2]!.text as Said)[l]).toContain(`${MAX_SITES} `);
    }
  });

  it('gives no minutes to the pause (Geoff, 2026-12-22): it only opens or closes', () => {
    const [, close, open] = article('pause/how').steps;
    for (const l of LANGS) expect(`${(close!.text as Said)[l]} ${(open!.text as Said)[l]}`).not.toMatch(/\d/);
  });

  it('names buttons the way they stand on the screen', () => {
    const words: Record<Lang, string[]> = { en: Object.keys(nl), nl: Object.values(nl), de: Object.values(de), fr: Object.values(fr) };
    const quoted: Record<Lang, RegExp> = { en: /“([^”]+)”/g, nl: /“([^”]+)”/g, de: /„([^“]+)“/g, fr: /« ([^»]+) »/g };
    const plain = (s: string) => s.replace(/\{\w+\}/g, '#').replace(/…|\b\d+:\d+|\b\d+/g, '#').replace(/\.$/, '');
    const wrong = Object.values(IPHONE.texts).flatMap((text) => {
      if (!text) return [];
      return LANGS.flatMap((l) => {
        const known = new Set(words[l].map(plain));
        return [...text[l].matchAll(quoted[l])].map((m) => m[1]!).filter((label) => !known.has(plain(label))).map((label) => `${l}: ${label}`);
      });
    });
    expect(wrong).toEqual([]);
  });
});
