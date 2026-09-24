/**
 * Website blocking (v2). The accessibility service reads only the host in a
 * supported browser's address bar (BrowserUrlReader), and only while the user
 * has sites on this list or Browser AI switched on (CLAUDE.md rule 2).
 */

/** Suggestions on the Websites tab: the usual endless feeds. */
export const SITE_SUGGESTIONS = [
  'reddit.com',
  'x.com',
  'instagram.com',
  'tiktok.com',
  'youtube.com',
  'facebook.com',
  '9gag.com',
] as const;

/**
 * What the user typed, as a bare host: "https://www.Reddit.com/r/all" →
 * "reddit.com". Null when it cannot be a website address.
 */
export function normalizeSite(input: string): string | null {
  let v = input.trim().toLowerCase();
  if (v.length === 0 || /\s/.test(v)) return null;
  v = v.replace(/^[a-z]+:\/\//, '');
  v = v.split(/[/?#]/)[0] ?? '';
  v = v.replace(/^.*@/, '').replace(/:\d+$/, '').replace(/^www\./, '').replace(/\.$/, '');
  if (!v.includes('.')) return null;
  if (!/^[a-z0-9.-]+$/.test(v)) return null;
  if (v.startsWith('.') || v.startsWith('-') || v.includes('..')) return null;
  const tld = v.slice(v.lastIndexOf('.') + 1);
  if (tld.length < 2) return null;
  return v;
}

/**
 * The blocked entry that covers `host`, if any. A block on reddit.com covers
 * old.reddit.com and m.reddit.com too, but never notreddit.com.
 */
export function matchSite(host: string, blocked: readonly string[]): string | null {
  const h = host.toLowerCase().replace(/^www\./, '');
  for (const site of blocked) {
    if (h === site || h.endsWith(`.${site}`)) return site;
  }
  return null;
}
