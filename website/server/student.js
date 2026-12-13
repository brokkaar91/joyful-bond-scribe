/**
 * Student check by school email (Geoff, 2026-12-13). The app sends a school
 * address; we mail a 6-digit code there and hand back a signed ticket. The
 * app sends the ticket and the code back; if they match, the person is a
 * student. Nothing is stored: the ticket carries only a keyed hash of the
 * address, signed together with the code, so the code can't be worked out
 * from it. A code never expires (Geoff, 2026-12-13): some school mail servers
 * deliver hours late. Guessing is held back by the Worker's rate limit.
 */
import { SCHOOL_DOMAINS } from './school-domains.js';

const enc = new TextEncoder();

const SCHOOLS = new Set(SCHOOL_DOMAINS.split('\n'));

/** Academic domain endings that only schools can get. */
const ACADEMIC_SUFFIXES = ['.edu', '.ac.uk', '.edu.au', '.ac.nz', '.ac.be', '.ac.at', '.edu.mx', '.ac.jp'];

/**
 * Mail providers anyone can sign up with. Never a school, even if a list
 * somewhere says so. Matched on the first label too (hotmail.nl, yahoo.fr).
 */
const PERSONAL = new Set([
  'gmail.com', 'googlemail.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com', 'msn.com',
  'proton.me', 'protonmail.com', 'pm.me', 'gmx.net', 'gmx.com', 'web.de', 't-online.de', 'freenet.de',
  'ziggo.nl', 'kpnmail.nl', 'kpnplanet.nl', 'planet.nl', 'xs4all.nl', 'home.nl', 'chello.nl', 'telfort.nl', 'tele2.nl',
  'telenet.be', 'skynet.be', 'proximus.be', 'scarlet.be',
  'orange.fr', 'wanadoo.fr', 'free.fr', 'laposte.net', 'sfr.fr', 'neuf.fr',
  'mail.com', 'zoho.com', 'yandex.com', 'mail.ru', 'tutanota.com', 'tuta.io', 'fastmail.com', 'hey.com', 'qq.com',
]);
const PERSONAL_BRANDS = new Set(['hotmail', 'outlook', 'live', 'yahoo', 'ymail', 'gmx', 'yandex']);

/** @param {string} email */
export function domainOf(email) {
  const at = email.lastIndexOf('@');
  return at < 0 ? '' : email.slice(at + 1).trim().toLowerCase().replace(/\.+$/, '');
}

/** A personal mailbox (Gmail, Hotmail, Yahoo, …): never a student address. @param {string} domain */
export function isPersonalDomain(domain) {
  if (PERSONAL.has(domain)) return true;
  return PERSONAL_BRANDS.has(domain.split('.')[0] ?? '');
}

/**
 * Whether the address belongs to a school: the domain or one of its parents
 * is on the list (student.uva.nl → uva.nl), or it ends in an academic suffix.
 * @param {string} email
 */
export function isSchoolEmail(email) {
  const domain = domainOf(email);
  if (!domain || !domain.includes('.') || isPersonalDomain(domain)) return false;
  if (ACADEMIC_SUFFIXES.some((s) => domain.endsWith(s))) return true;
  const parts = domain.split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    if (SCHOOLS.has(parts.slice(i).join('.'))) return true;
  }
  return false;
}

/**
 * One school address, one student price (Geoff, 2026-12-13). Optional: only
 * with the STUDENT_DB binding (Cloudflare D1). The table is made on first use.
 * @typedef {{ prepare: (sql: string) => { bind: (...v: unknown[]) => any, first: () => Promise<any>, run: () => Promise<unknown> } }} D1
 */
const TABLE = 'CREATE TABLE IF NOT EXISTS student_checks (who TEXT PRIMARY KEY, checked_at INTEGER NOT NULL)';

/** Whether this address already unlocked the student price. @param {D1} db @param {string} who */
export async function alreadyUsed(db, who) {
  await db.prepare(TABLE).run();
  return !!(await db.prepare('SELECT who FROM student_checks WHERE who = ?').bind(who).first());
}

/** Remember that it did; false when another phone got there first. @param {D1} db @param {string} who @param {number} now */
export async function markUsed(db, who, now) {
  await db.prepare(TABLE).run();
  const result = await db.prepare('INSERT OR IGNORE INTO student_checks (who, checked_at) VALUES (?, ?)').bind(who, now).run();
  return (/** @type {any} */ (result)?.meta?.changes ?? /** @type {any} */ (result)?.changes ?? 0) > 0;
}

/** The keyed hash of an address, as the ticket and the table hold it. @param {string} email @param {string} secret */
export function whoOf(email, secret) {
  return hmac(secret, `who:${email}`);
}

/** @param {Uint8Array} bytes */
function toBase64Url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** @param {string} secret @param {string} text */
async function hmac(secret, text) {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(`screenlimit-student:${secret}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return toBase64Url(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text))));
}

/** Six random digits. */
export function newCode() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  return String(n).padStart(6, '0');
}

/**
 * The ticket the app keeps while the person waits for their mail, however long.
 * @param {string} email @param {string} code @param {string} secret
 */
export async function makeTicket(email, code, secret) {
  const who = await whoOf(email, secret);
  const sig = await hmac(secret, `ticket:${who}:${code}`);
  return `${who}.${sig}`;
}

/**
 * 'ok' or 'wrong'. Compared in constant time.
 * @param {string} ticket @param {string} code @param {string} secret
 * @returns {Promise<'ok' | 'wrong'>}
 */
export async function checkTicket(ticket, code, secret) {
  const parts = String(ticket ?? '').split('.');
  if (parts.length !== 2 || !/^\d{6}$/.test(String(code ?? ''))) return 'wrong';
  const [who, sig] = parts;
  const expected = await hmac(secret, `ticket:${who}:${code}`);
  if (expected.length !== sig.length) return 'wrong';
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0 ? 'ok' : 'wrong';
}

/** The code email, in the app's language. @param {'en' | 'nl' | 'de' | 'fr'} lang @param {string} code */
export function codeEmail(lang, code) {
  const t = {
    en: { subject: `${code} is your ScreenLimit student code`, lead: 'Your student code for ScreenLimit:', note: 'Type it in the ScreenLimit app, whenever this email arrives. Didn’t ask for it? Ignore this email.' },
    nl: { subject: `${code} is je studentencode voor ScreenLimit`, lead: 'Je studentencode voor ScreenLimit:', note: 'Typ hem in de ScreenLimit-app, ook als deze mail later binnenkomt. Niet aangevraagd? Dan kun je deze mail negeren.' },
    de: { subject: `${code} ist dein Studierenden-Code für ScreenLimit`, lead: 'Dein Studierenden-Code für ScreenLimit:', note: 'Gib ihn in der ScreenLimit-App ein, auch wenn diese Mail später ankommt. Nicht angefordert? Dann ignorier diese Mail einfach.' },
    fr: { subject: `${code} est ton code étudiant ScreenLimit`, lead: 'Ton code étudiant pour ScreenLimit :', note: 'Saisis-le dans l’appli ScreenLimit, même si cet e-mail arrive plus tard. Tu ne l’as pas demandé ? Ignore cet e-mail.' },
  }[lang];
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;color:#2E2A3D;line-height:1.5">
<p>${t.lead}</p>
<p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:16px 0">${code}</p>
<p style="color:#5F5973">${t.note}</p>
<p style="color:#726C88;font-size:13px">ScreenLimit · getscreenlimit.com</p>
</div>`;
  return { subject: t.subject, html, text: `${t.lead} ${code}\n\n${t.note}` };
}
