import type { IconName } from '@/components/Icon';
import { language, type Language } from '@/i18n';

import raw from './manual.json';
import { PHONE_MANUAL } from './manualPhone';

/**
 * The manual (Geoff, 2026-10-04: HM1 + HM5 + HM4). One source of text, in
 * English, Dutch, German and French, read by the help centre (src/app/help), the (?) sheets on
 * key screens (src/components/HelpButton.tsx) and the website's /help pages,
 * which copy this JSON before every build. Pure: no React Native imports.
 */
/**
 * English and Dutch everywhere; German and French for everything this release
 * ships (a test checks it). Text of a module that is `off` may lack them and
 * then reads in English, until that module ships.
 */
type Text = { en: string; nl: string; de?: string; fr?: string };
const pick = (text: Text, lang: Language): string => text[lang] ?? text.en;

type StoredStep = { title: Text; text: Text; module?: string };
type StoredArticle = {
  id: string;
  title: Text;
  intro: Text;
  steps: StoredStep[];
  tips: Text[];
  premium?: boolean;
  try?: { label: Text; route: string };
  /** The module it explains; left out while that module is in `off`. */
  module?: string;
};
type StoredChapter = { id: string; icon: string; title: Text; sub: Text; articles: StoredArticle[]; module?: string };
/**
 * `off` lists the modules this release ships without (src/config/features.ts;
 * a test keeps the two in step). Their chapters and articles are not shown, in
 * the app or on the website (website/scripts/sync-data.mjs). A step can carry
 * a module too, and is then left out the same way.
 */
type StoredManual = { off: string[]; chapters: StoredChapter[]; spots: Record<string, string> };

/** What one kind of phone says differently: articles it leaves out, and lines by their English text (null: left out). */
export type PhoneManual = { hide: readonly string[]; texts: Readonly<Record<string, Required<Text> | null>> };

export type ManualStep = { title: string; text: string };
export type ManualArticle = {
  id: string;
  /** "chapter/article", the address used by links and the (?) sheets. */
  key: string;
  chapterId: string;
  title: string;
  intro: string;
  steps: ManualStep[];
  tips: string[];
  premium: boolean;
  try: { label: string; route: string } | null;
};
export type ManualChapter = { id: string; n: number; icon: IconName; title: string; sub: string; articles: ManualArticle[] };

const STORED = raw as StoredManual;
const shipped = (item: { module?: string }) => !item.module || !STORED.off.includes(item.module);

/** The manual as this release ships it, on one kind of phone. */
export function manualFor(phone: PhoneManual): StoredManual {
  const said = (text: Text): Text | null => (text.en in phone.texts ? (phone.texts[text.en] ?? null) : text);
  const say = (text: Text): Text => said(text) ?? text;
  const article = (a: StoredArticle): StoredArticle => ({
    ...a,
    title: say(a.title),
    intro: say(a.intro),
    steps: a.steps.filter((s) => shipped(s) && said(s.text)).map((s) => ({ ...s, title: say(s.title), text: say(s.text) })),
    tips: a.tips.filter(said).map(say),
  });
  return {
    ...STORED,
    chapters: STORED.chapters
      .filter(shipped)
      .map((c) => ({
        ...c,
        title: say(c.title),
        sub: say(c.sub),
        articles: c.articles.filter((a) => shipped(a) && !phone.hide.includes(`${c.id}/${a.id}`)).map(article),
      }))
      .filter((c) => c.articles.length > 0),
  };
}

const MANUAL = manualFor(PHONE_MANUAL);

/** Every screen that has a (?) button. */
export type HelpSpot =
  | 'today'
  | 'focus'
  | 'blocks'
  | 'blocksApps'
  | 'websites'
  | 'insights'
  | 'apps'
  | 'modules'
  | 'permissions'
  | 'timers'
  | 'nudges'
  | 'strict'
  | 'blockEditor'
  | 'doomscroll'
  | 'siteKey'
  | 'oem'
  | 'premium'
  | 'invite';

function article(chapterId: string, a: StoredArticle, lang: Language): ManualArticle {
  return {
    id: a.id,
    key: `${chapterId}/${a.id}`,
    chapterId,
    title: pick(a.title, lang),
    intro: pick(a.intro, lang),
    steps: a.steps.map((s) => ({ title: pick(s.title, lang), text: pick(s.text, lang) })),
    tips: a.tips.map((t) => pick(t, lang)),
    premium: a.premium === true,
    try: a.try ? { label: pick(a.try.label, lang), route: a.try.route } : null,
  };
}

/** The manual in the app's language (or the one given), looked up each time it is read. */
export function manualChapters(lang: Language = language()): ManualChapter[] {
  return MANUAL.chapters.map((c, i) => ({
    id: c.id,
    n: i + 1,
    icon: c.icon as IconName,
    title: pick(c.title, lang),
    sub: pick(c.sub, lang),
    articles: c.articles.map((a) => article(c.id, a, lang)),
  }));
}

export function manualChapter(id: string, lang: Language = language()): ManualChapter | null {
  return manualChapters(lang).find((c) => c.id === id) ?? null;
}

/** Every article in reading order: the tutorial goes through them one by one. */
export function manualArticles(lang: Language = language()): ManualArticle[] {
  return manualChapters(lang).flatMap((c) => c.articles);
}

export function manualArticle(key: string, lang: Language = language()): ManualArticle | null {
  return manualArticles(lang).find((a) => a.key === key) ?? null;
}

/** The article before and after this one, across chapters, for "Next" in the tutorial. */
export function neighbours(key: string, lang: Language = language()): { prev: ManualArticle | null; next: ManualArticle | null } {
  const all = manualArticles(lang);
  const i = all.findIndex((a) => a.key === key);
  if (i < 0) return { prev: null, next: null };
  return { prev: all[i - 1] ?? null, next: all[i + 1] ?? null };
}

export function spotArticle(spot: HelpSpot, lang: Language = language()): ManualArticle | null {
  const key = MANUAL.spots[spot];
  return key ? manualArticle(key, lang) : null;
}

/** Lower case, accents off and curly quotes straight, so "e" finds "é" and "dont" finds "don’t". */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘'`]/g, '')
    .replace(/[“”"]/g, ' ');
}

/**
 * Search the manual: every word must appear somewhere in an article. A match
 * in the title ranks above one in the intro, which ranks above the steps and tips.
 */
export function searchManual(query: string, lang: Language = language()): ManualArticle[] {
  const words = normalise(query).split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return [];
  const scored: { a: ManualArticle; score: number; order: number }[] = [];
  manualArticles(lang).forEach((a, order) => {
    const chapter = MANUAL.chapters.find((c) => c.id === a.chapterId);
    const title = normalise(a.title);
    const intro = normalise(`${a.intro} ${chapter ? pick(chapter.title, lang) : ''}`);
    const body = normalise([...a.steps.flatMap((s) => [s.title, s.text]), ...a.tips].join(' '));
    let score = 0;
    for (const w of words) {
      if (title.includes(w)) score += 3;
      else if (intro.includes(w)) score += 2;
      else if (body.includes(w)) score += 1;
      else return;
    }
    scored.push({ a, score, order });
  });
  return scored.sort((x, y) => y.score - x.score || x.order - y.order).map((s) => s.a);
}
