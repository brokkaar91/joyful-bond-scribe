import type { APIRoute } from 'astro';
import { SITE_URL } from '../i18n/site';
import manual from '../data/manual.json';
import { getPosts, postPath, slugOf } from '../lib/blog';
import { getPages, pagePath } from '../lib/pages';

/** Every indexable page, in both languages, with its translation linked. */
const PAGES = [
  '/',
  '/science',
  '/help',
  ...manual.chapters.map((c) => `/help/${c.id}`),
  '/plan',
  '/blog',
  '/privacy',
  '/terms',
  '/contact',
  '/delete-account',
];

export const GET: APIRoute = async () => {
  const url = (path: string) => new URL(path, SITE_URL).href;
  const nl = (path: string) => (path === '/' ? '/nl/' : `/nl${path}`);
  const entries = PAGES.flatMap((path) =>
    [path, nl(path)].map(
      (loc) => `  <url>
    <loc>${url(loc)}</loc>
    <xhtml:link rel="alternate" hreflang="en" href="${url(path)}"/>
    <xhtml:link rel="alternate" hreflang="nl" href="${url(nl(path))}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${url(path)}"/>
  </url>`,
    ),
  );
  // Blog articles: both languages share a slug (tests/blog.test.mjs checks the pair exists).
  const posts = await getPosts('en');
  const blogEntries = posts.map((p) => {
    const slug = slugOf(p);
    const en = url(postPath('en', slug));
    const nlUrl = url(postPath('nl', slug));
    const lastmod = (p.data.updated ?? p.data.published).toISOString().slice(0, 10);
    return [en, nlUrl]
      .map(
        (loc) => `  <url>
    <loc>${loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <xhtml:link rel="alternate" hreflang="en" href="${en}"/>
    <xhtml:link rel="alternate" hreflang="nl" href="${nlUrl}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${en}"/>
  </url>`,
      )
      .join('\n');
  });
  entries.push(...blogEntries);
  // SEO pages (src/lib/pages.ts), and /compare once a comparison exists.
  const seo = getPages('en');
  const seoPaths = [
    ...(seo.some((p) => p.data.kind === 'compare') ? [{ slug: 'compare', lastmod: '' }] : []),
    ...seo.map((p) => ({ slug: p.slug, lastmod: p.data.updated.toISOString().slice(0, 10) })),
  ];
  for (const { slug, lastmod } of seoPaths) {
    const en = url(pagePath('en', slug));
    const nlUrl = url(pagePath('nl', slug));
    for (const loc of [en, nlUrl]) {
      entries.push(`  <url>
    <loc>${loc}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}
    <xhtml:link rel="alternate" hreflang="en" href="${en}"/>
    <xhtml:link rel="alternate" hreflang="nl" href="${nlUrl}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${en}"/>
  </url>`);
    }
  }
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
