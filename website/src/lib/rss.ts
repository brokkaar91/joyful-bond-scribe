import { SITE_URL, localPath, type Lang } from '../i18n/site';
import { postPath, postsFor } from './blog';

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A plain RSS 2.0 feed of one language's live articles (titles and summaries only). */
export async function rssFeed(lang: Lang): Promise<Response> {
  const url = (path: string) => new URL(path, SITE_URL).href;
  const posts = (await postsFor(lang)).filter((p) => p.data.status === 'live');
  const items = posts
    .map(
      (p) => `    <item>
      <title>${escape(p.data.title)}</title>
      <link>${url(postPath(lang, p.data.slug))}</link>
      <guid isPermaLink="true">${url(postPath(lang, p.data.slug))}</guid>
      <description>${escape(p.data.description)}</description>
      <pubDate>${p.data.date.toUTCString()}</pubDate>
    </item>`,
    )
    .join('\n');
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>ScreenLimit blog</title>
    <link>${url(localPath(lang, '/blog'))}</link>
    <atom:link href="${url(localPath(lang, '/blog/rss.xml'))}" rel="self" type="application/rss+xml"/>
    <description>${lang === 'nl' ? 'Artikelen over doomscrollen, schermtijd, focus en AI.' : 'Articles about doomscrolling, screen time, focus and AI.'}</description>
    <language>${lang === 'nl' ? 'nl-NL' : 'en-GB'}</language>
${items}
  </channel>
</rss>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
