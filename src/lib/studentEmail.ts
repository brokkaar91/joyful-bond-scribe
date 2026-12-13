/**
 * The quick check in the app, before anything is sent: a personal mailbox
 * (Gmail, Hotmail, …) is never a school address. The website does the real
 * check against the list of schools (website/server/student.js, the same
 * providers).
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

export function isPersonalEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split('@')[1] ?? '';
  return PERSONAL.has(domain) || PERSONAL_BRANDS.has(domain.split('.')[0] ?? '');
}
