import { cleanCode, isCode, isEmail, marketingConsent, normaliseEmail, resendWait, RESEND_AFTER_S } from '../account';

describe('the e-mail address', () => {
  it('is sent in lower case, without spaces around it', () => {
    expect(normaliseEmail('  Geoff@Example.COM ')).toBe('geoff@example.com');
  });

  it('accepts a plausible address and refuses the rest', () => {
    expect(isEmail('geoff@example.com')).toBe(true);
    expect(isEmail(' sanne.de.vries@student.uva.nl ')).toBe(true);
    for (const bad of ['', 'geoff', 'geoff@', '@example.com', 'geoff@example', 'ge off@example.com', 'a@b.c']) {
      expect(isEmail(bad)).toBe(false);
    }
  });
});

describe('the code from the e-mail', () => {
  it('keeps digits only, as typed or pasted', () => {
    expect(cleanCode('123 456')).toBe('123456');
    expect(cleanCode('Your code: 654-321')).toBe('654321');
  });

  it('needs 6 to 10 digits', () => {
    expect(isCode('123456')).toBe(true);
    expect(isCode('12345')).toBe(false);
    expect(isCode('12345a')).toBe(false);
  });

  it('can be sent again after a minute', () => {
    expect(resendWait(null, 0)).toBe(0);
    expect(resendWait(1_000, 1_000)).toBe(RESEND_AFTER_S);
    expect(resendWait(0, 59_000)).toBe(1);
    expect(resendWait(0, 61_000)).toBe(0);
  });
});

describe('marketing consent', () => {
  it('is a yes only when ticked, with the moment', () => {
    const now = new Date('2026-10-12T18:00:00Z');
    expect(marketingConsent(true, now)).toEqual({ marketing_opt_in: true, marketing_opt_in_at: '2026-10-12T18:00:00.000Z' });
    expect(marketingConsent(false, now)).toEqual({ marketing_opt_in: false, marketing_opt_in_at: null });
  });
});
