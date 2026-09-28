import type { APIRoute } from 'astro';
import { SITE_URL } from '../i18n/site';
import { postPath, postsFor } from '../lib/blog';

/** Every indexable page, in both languages, with its translation linked. */
const PAGES = ['/', '/science', '/blog', '/plan', '/privacy', '/terms', '/contact', '/delete-account'];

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
  // Blog articles: each language separately, linked to its translation when there is one.
  const live = async (lang: 'en' | 'nl') => (await postsFor(lang)).filter((p) => p.data.status === 'live');
  const [en, nlPosts] = await Promise.all([live('en'), live('nl')]);
  const posts = [...en, ...nlPosts].map((p) => {
    const other = p.data.lang === 'en' ? 'nl' : 'en';
    const twin = (other === 'en' ? en : nlPosts).find((q) => q.data.slug === p.data.translation);
    const alt = twin
      ? `
    <xhtml:link rel="alternate" hreflang="${p.data.lang}" href="${url(postPath(p.data.lang, p.data.slug))}"/>
    <xhtml:link rel="alternate" hreflang="${other}" href="${url(postPath(other, twin.data.slug))}"/>`
      : '';
    return `  <url>
    <loc>${url(postPath(p.data.lang, p.data.slug))}</loc>
    <lastmod>${(p.data.updated ?? p.data.date).toISOString().slice(0, 10)}</lastmod>${alt}
  </url>`;
  });
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[...entries, ...posts].join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
