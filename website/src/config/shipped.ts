import manual from '../data/manual.json';

/**
 * Which app modules this release ships, so the site never shows one the app
 * leaves out (v1, docs/DECISIONS.md, 2026-10-11). Read from the manual's
 * "off" list, which is copied from the app before every build and kept in step
 * with the app's build flags by src/lib/__tests__/manual.test.ts.
 */
const off = new Set<string>(manual.off);

export const shipped = (module: 'ai' | 'feed' | 'websites' | 'siteGuard' | 'invites' | 'detox'): boolean => !off.has(module);
