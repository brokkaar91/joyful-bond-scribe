/**
 * Rebuilds server/school-domains.js from the open Hipo list of university
 * domains plus EXTRA (Dutch and Belgian schools it misses, MBO colleges
 * included). Run from website/: node scripts/build-school-domains.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';

const SOURCE = 'https://raw.githubusercontent.com/Hipo/university-domains-list/master/world_universities_and_domains.json';
const EXTRA = new URL('./school-domains-extra.txt', import.meta.url);
const OUT = new URL('../server/school-domains.js', import.meta.url);

const schools = await (await fetch(SOURCE)).json();
const domains = new Set();
for (const school of schools) {
  for (const d of school.domains ?? []) {
    const clean = String(d).trim().toLowerCase().replace(/^\.+/, '');
    if (clean.includes('.') && !clean.includes(' ')) domains.add(clean);
  }
}
for (const line of readFileSync(EXTRA, 'utf8').split(/\s+/)) if (line) domains.add(line.toLowerCase());

const body = [...domains].sort().join('\n');
writeFileSync(
  OUT,
  `/**
 * Email domains of schools: universities, universities of applied sciences and
 * MBO colleges. From the open Hipo list (github.com/Hipo/university-domains-list,
 * MIT licence, ${schools.length} schools), plus Dutch and Belgian schools it misses.
 * A student address on a subdomain (student.uva.nl) matches its school (uva.nl).
 * Regenerate: website/scripts/build-school-domains.mjs.
 */
export const SCHOOL_DOMAINS = \`${body}\`;
`,
);
console.log(`${domains.size} domains`);
