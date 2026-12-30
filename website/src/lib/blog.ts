/**
 * Blog articles, read straight from Markdown files:
 *
 *   src/content/blog/en/<slug>.md   → /blog/<slug>
 *   src/content/blog/nl/<slug>.md   → /nl/blog/<slug>
 *
 * Both languages share the slug, so the language switch and hreflang link the
 * two versions without extra bookkeeping. tests/blog.test.mjs checks every
 * article against the quality bar in BLOG.md; check() below stops a build that
 * misses a required field.
 *
 * (Not an Astro content collection on purpose: `astro sync` resolves the app's
 * tsconfig one folder up, which extends expo and fails when the app's packages
 * are not installed, as on Cloudflare.)
 */
import type { MarkdownHeading, MarkdownInstance } from 'astro';
import type { Lang } from '../i18n/site';

export const CLUSTERS = ['doomscrolling', 'sleep', 'focus', 'study', 'apps', 'wellbeing', 'parents', 'ai'] as const;
export type Cluster = (typeof CLUSTERS)[number];

type Source = { title: string; publisher: string; year: number; url: string };
type Frontmatter = {
  title: string;
  description: string;
  published: string | Date;
  updated?: string | Date;
  cluster: Cluster;
  keyword: string;
  takeaways: string[];
  stat?: { value: string; label: string; source: string; url: string };
  calculator?: 'years';
  /** The nine questions as a list to tick (HabitCheck.astro). */
  check?: 'habits';
  faq?: { q: string; a: string }[];
  sources: Source[];
  draft?: boolean;
};

export type Post = {
  /** 'en/stop-doomscrolling' */
  id: string;
  slug: string;
  lang: Lang;
  data: Omit<Frontmatter, 'published' | 'updated'> & { published: Date; updated?: Date };
  body: string;
  Content: MarkdownInstance<Frontmatter>['Content'];
  headings: MarkdownHeading[];
};

const files = import.meta.glob<MarkdownInstance<Frontmatter>>('../content/blog/{en,nl}/*.md', { eager: true });

function check(id: string, fm: Frontmatter): void {
  const missing = (['title', 'description', 'published', 'cluster', 'keyword', 'takeaways', 'sources'] as const).filter((k) => !fm[k]);
  if (missing.length) throw new Error(`blog ${id}: missing ${missing.join(', ')}`);
  if (!CLUSTERS.includes(fm.cluster)) throw new Error(`blog ${id}: unknown cluster ${fm.cluster}`);
  if (Number.isNaN(new Date(fm.published).getTime())) throw new Error(`blog ${id}: bad date ${String(fm.published)}`);
}

const ALL: Post[] = Object.entries(files).map(([file, md]) => {
  const m = file.match(/\/(en|nl)\/([^/]+)\.md$/);
  if (!m) throw new Error(`blog: unexpected file ${file}`);
  const [, lang, slug] = m as unknown as [string, Lang, string];
  const id = `${lang}/${slug}`;
  check(id, md.frontmatter);
  const fm = md.frontmatter;
  return {
    id,
    slug,
    lang,
    data: { ...fm, published: new Date(fm.published), updated: fm.updated ? new Date(fm.updated) : undefined },
    body: md.rawContent(),
    Content: md.Content,
    headings: md.getHeadings(),
  };
});

export const slugOf = (post: Post): string => post.slug;
export const postPath = (lang: Lang, slug: string): string => (lang === 'nl' ? `/nl/blog/${slug}` : `/blog/${slug}`);
export const blogPath = (lang: Lang): string => (lang === 'nl' ? '/nl/blog' : '/blog');

/** Published articles in one language, newest first. Drafts and future dates stay out. */
export async function getPosts(lang: Lang): Promise<Post[]> {
  const now = Date.now();
  return ALL.filter((p) => p.lang === lang && !p.data.draft && p.data.published.getTime() <= now).sort(
    (a, b) => b.data.published.getTime() - a.data.published.getTime(),
  );
}

/** Minutes to read, at 220 words a minute. */
export function readingMinutes(body: string | undefined): number {
  const words = (body ?? '').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

/** Up to three other articles: same cluster first, then the newest. */
export function related(post: Post, posts: Post[]): Post[] {
  const others = posts.filter((p) => p.id !== post.id);
  const same = others.filter((p) => p.data.cluster === post.data.cluster);
  const rest = others.filter((p) => p.data.cluster !== post.data.cluster);
  return [...same, ...rest].slice(0, 3);
}

export function formatDate(date: Date, lang: Lang): string {
  return date.toLocaleDateString(lang === 'nl' ? 'nl-NL' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export const CLUSTER_LABEL: Record<Cluster, { en: string; nl: string }> = {
  doomscrolling: { en: 'Doomscrolling', nl: 'Doomscrollen' },
  sleep: { en: 'Sleep', nl: 'Slaap' },
  focus: { en: 'Focus', nl: 'Focus' },
  study: { en: 'Studying', nl: 'Studeren' },
  apps: { en: 'Apps & tools', nl: 'Apps & tools' },
  wellbeing: { en: 'Wellbeing', nl: 'Welzijn' },
  parents: { en: 'Parents', nl: 'Ouders' },
  ai: { en: 'AI & thinking', nl: 'AI & denken' },
};

/** Per-article share image if scripts/blog-og.py made one, else the site's own. */
export function ogImageFor(lang: Lang, slug: string, exists: (path: string) => boolean): string {
  const own = `/og/blog/${lang}/${slug}.png`;
  return exists(own) ? own : `/og-${lang}.png`;
}
