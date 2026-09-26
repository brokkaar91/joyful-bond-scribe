import { isEmail } from '../email';

jest.mock('@/db/repositories', () => {
  const store: Record<string, unknown> = {};
  return {
    getSetting: jest.fn(async (k: string, d: unknown) => (k in store ? store[k] : d)),
    setSetting: jest.fn(async (k: string, v: unknown) => {
      store[k] = v;
    }),
  };
});

// eslint-disable-next-line import/first
import { newsletterState, subscribeNewsletter } from '@/services/newsletter';

const reply = (status: number, body: object) =>
  jest.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('isEmail', () => {
  it('matches the website check', () => {
    expect(isEmail('a@b.nl')).toBe(true);
    expect(isEmail(' a@b.nl ')).toBe(true);
    expect(isEmail('a@b')).toBe(false);
    expect(isEmail('nope')).toBe(false);
  });
});

describe('subscribeNewsletter', () => {
  it('sends only the address, language, platform and place in the app', async () => {
    const send = reply(200, { ok: true });
    expect(await subscribeNewsletter(' Amy@Example.NL ', 'app-report', send)).toBe('ok');
    const [url, init] = (send as jest.Mock).mock.calls[0];
    expect(url).toBe('https://getscreenlimit.com/api/waitlist');
    expect(JSON.parse(init.body)).toEqual({ email: 'amy@example.nl', lang: 'en', platform: 'android', source: 'app-report' });
    expect(await newsletterState()).toBe('subscribed');
  });

  it('refuses a bad address without sending anything', async () => {
    const send = reply(200, { ok: true });
    expect(await subscribeNewsletter('nope', 'app-challenge', send)).toBe('invalid');
    expect(send).not.toHaveBeenCalled();
  });

  it('reports a failure, offline or from the server', async () => {
    expect(await subscribeNewsletter('a@b.nl', 'app-challenge', reply(502, { ok: false, error: 'brevo' }))).toBe('error');
    const offline = jest.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(await subscribeNewsletter('a@b.nl', 'app-challenge', offline)).toBe('error');
  });
});
