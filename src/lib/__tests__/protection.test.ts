import { protectionStatus } from '../protection';

const base = { nativeAvailable: true, accessibility: false, serviceHealthy: false, usageStats: false };

describe('protectionStatus', () => {
  it('is protected only when the accessibility service is on and running', () => {
    expect(protectionStatus({ ...base, accessibility: true, serviceHealthy: true })).toBe('protected');
  });

  it('falls back to backup when only usage access is there', () => {
    expect(protectionStatus({ ...base, usageStats: true })).toBe('backup');
  });

  it('counts an enabled but killed service as not protected', () => {
    expect(protectionStatus({ ...base, accessibility: true, serviceHealthy: false })).toBe('off');
    expect(protectionStatus({ ...base, accessibility: true, usageStats: true })).toBe('backup');
  });

  it('needs "show on top" for the backup, which cannot open the pause without it', () => {
    expect(protectionStatus({ ...base, usageStats: true, overlay: false })).toBe('off');
    expect(protectionStatus({ ...base, usageStats: true, overlay: true })).toBe('backup');
    expect(protectionStatus({ ...base, accessibility: true, serviceHealthy: true, overlay: false })).toBe('protected');
  });

  it('is off with neither, and unavailable without the native module', () => {
    expect(protectionStatus(base)).toBe('off');
    expect(protectionStatus({ ...base, nativeAvailable: false, usageStats: true })).toBe('unavailable');
  });
});
