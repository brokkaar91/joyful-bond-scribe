import { SITE_URL, type Lang } from '../i18n/site';
import { blogPath, getPosts, postPath, slugOf } from './blog';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A plain RSS 2.0 feed of the blog in one language: title, summary, link, date. */
export async function blogRss(lang: Lang): Promise<Response> {
  const posts = await getPosts(lang);
  const home = new URL(blogPath(lang), SITE_URL).href;
  const title = lang === 'nl' ? 'ScreenLimit Blog (Nederlands)' : 'ScreenLimit Blog';
  const description =
    lang === 'nl'
      ? 'Praktische artikelen met bronnen over doomscrollen, schermtijd, slaap en focus.'
      : 'Practical, sourced articles about doomscrolling, screen time, sleep and focus.';
  const items = posts
    .map((p) => {
      const link = new URL(postPath(lang, slugOf(p)), SITE_URL).href;
      return `    <item>
      <title>${esc(p.data.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <description>${esc(p.data.description)}</description>
      <pubDate>${p.data.published.toUTCString()}</pubDate>
    </item>`;
    })
    .join('\n');
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(title)}</title>
    <link>${home}</link>
    <atom:link href="${home}/rss.xml" rel="self" type="application/rss+xml"/>
    <description>${esc(description)}</description>
    <language>${lang === 'nl' ? 'nl-NL' : 'en-GB'}</language>
${items}
  </channel>
</rss>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
