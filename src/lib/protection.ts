/**
 * Whether blocking works right now, for the status pill on Today and the
 * "blocks are paused" sheet (v2). The fast path is the accessibility service;
 * usage access is the slower backup (CLAUDE.md rule 3).
 */
export type Protection = 'protected' | 'backup' | 'off' | 'unavailable';

export function protectionStatus(p: {
  nativeAvailable: boolean;
  accessibility: boolean;
  serviceHealthy: boolean;
  usageStats: boolean;
}): Protection {
  if (!p.nativeAvailable) return 'unavailable';
  if (p.accessibility && p.serviceHealthy) return 'protected';
  if (p.usageStats) return 'backup';
  return 'off';
}
