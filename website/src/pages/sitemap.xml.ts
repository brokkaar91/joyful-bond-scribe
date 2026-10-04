import type { APIRoute } from 'astro';
import { SITE_URL } from '../i18n/site';
import manual from '../data/manual.json';

/** Every indexable page, in both languages, with its translation linked. */
const PAGES = [
  '/',
  '/science',
  '/help',
  ...manual.chapters.map((c) => `/help/${c.id}`),
  '/plan',
  '/privacy',
  '/terms',
  '/contact',
  '/delete-account',
];

export const GET: APIRoute = () => {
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
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
