import { getCollection, type CollectionEntry } from 'astro:content';
import { localPath, type Lang } from '../i18n/site';

export type Post = CollectionEntry<'blog'>;

/**
 * Text that must never reach a live page: notes for Geoff, link placeholders
 * and the site's own [BRACKET] placeholders. A live article containing one
 * fails the build instead of going online half-finished.
 */
const UNFINISHED = /\[(GEOFF|BLOG-URL|TODO)\b|\[[A-Z][A-Z .-]{3,}\]/;

export function unfinishedMarker(body: string | undefined): string | null {
  return body?.match(UNFINISHED)?.[0] ?? null;
}

/** Live posts in one language, newest first. Concepts are included in dev only. */
export async function postsFor(lang: Lang): Promise<Post[]> {
  const posts = await getCollection(
    'blog',
    (p) => p.data.lang === lang && (p.data.status === 'live' || import.meta.env.DEV),
  );
  for (const p of posts) {
    if (p.data.status !== 'live') continue;
    const marker = unfinishedMarker(p.body);
    if (marker) throw new Error(`Blog "${p.data.slug}" is live but still contains ${marker}`);
    if (/^#\s/m.test(p.body ?? '')) {
      throw new Error(`Blog "${p.data.slug}": leave out the "# title" line, the page shows the title itself`);
    }
  }
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export function postPath(lang: Lang, slug: string): string {
  return localPath(lang, `/blog/${slug}`);
}

/** Where the language switch goes: the translation if it is live, else the other blog index. */
export async function translationPath(post: Post): Promise<string> {
  const other: Lang = post.data.lang === 'en' ? 'nl' : 'en';
  const slug = post.data.translation;
  if (slug && (await postsFor(other)).some((p) => p.data.slug === slug)) return postPath(other, slug);
  return localPath(other, '/blog');
}

export function formatDate(lang: Lang, date: Date): string {
  return new Intl.DateTimeFormat(lang === 'nl' ? 'nl-NL' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Amsterdam',
  }).format(date);
}

/** Rough reading time at 220 words a minute. */
export function readingMinutes(body: string | undefined): number {
  const words = (body ?? '').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}
