/**
 * SEO pages: evergreen pages outside the blog, for people who are choosing an
 * app (blog articles are for people with a question). One Markdown file per
 * page and language; the path follows the file:
 *
 *   src/content/pages/en/app-blocker-android.md     → /app-blocker-android
 *   src/content/pages/nl/features/focus-mode.md     → /nl/features/focus-mode
 *   src/content/pages/en/compare/one-sec.md         → /compare/one-sec
 *
 * Both languages share the path, so hreflang and the language switch work as
 * on every other page. tests/pages.test.mjs checks the quality bar (BLOG.md, section 8).
 */
import type { MarkdownHeading, MarkdownInstance } from 'astro';
import type { Lang } from '../i18n/site';

export const KINDS = ['landing', 'feature', 'compare', 'tool'] as const;
export type Kind = (typeof KINDS)[number];

type Source = { title: string; publisher: string; year: number; url: string };
type Frontmatter = {
  /** The <title>: keyword first, at most 65 characters. */
  title: string;
  /** The visible heading; may differ from the title. */
  h1: string;
  description: string;
  lead: string;
  keyword: string;
  kind: Kind;
  updated: string | Date;
  /** For comparisons: the day the other app was checked. */
  checked?: string | Date;
  tool?: 'years';
  faq?: { q: string; a: string }[];
  /** Site paths (without /nl) of pages to link at the bottom. */
  related?: string[];
  sources?: Source[];
};

export type SeoPage = {
  lang: Lang;
  /** 'features/focus-mode' */
  slug: string;
  data: Omit<Frontmatter, 'updated' | 'checked'> & { updated: Date; checked?: Date };
  body: string;
  Content: MarkdownInstance<Frontmatter>['Content'];
  headings: MarkdownHeading[];
};

const files = import.meta.glob<MarkdownInstance<Frontmatter>>('../content/pages/{en,nl}/**/*.md', { eager: true });

const ALL: SeoPage[] = Object.entries(files).map(([file, md]) => {
  const m = file.match(/\/content\/pages\/(en|nl)\/(.+)\.md$/);
  if (!m) throw new Error(`pages: unexpected file ${file}`);
  const [, lang, slug] = m as unknown as [string, Lang, string];
  const fm = md.frontmatter;
  const missing = (['title', 'h1', 'description', 'lead', 'keyword', 'kind', 'updated'] as const).filter((k) => !fm[k]);
  if (missing.length) throw new Error(`pages ${lang}/${slug}: missing ${missing.join(', ')}`);
  if (!KINDS.includes(fm.kind)) throw new Error(`pages ${lang}/${slug}: unknown kind ${fm.kind}`);
  return {
    lang,
    slug,
    data: { ...fm, updated: new Date(fm.updated), checked: fm.checked ? new Date(fm.checked) : undefined },
    body: md.rawContent(),
    Content: md.Content,
    headings: md.getHeadings(),
  };
});

export const pagePath = (lang: Lang, slug: string): string => (lang === 'nl' ? `/nl/${slug}` : `/${slug}`);

export function getPages(lang: Lang, kind?: Kind): SeoPage[] {
  return ALL.filter((p) => p.lang === lang && (!kind || p.data.kind === kind)).sort((a, b) => a.slug.localeCompare(b.slug));
}

export function findPage(lang: Lang, slug: string): SeoPage | undefined {
  return ALL.find((p) => p.lang === lang && p.slug === slug);
}
