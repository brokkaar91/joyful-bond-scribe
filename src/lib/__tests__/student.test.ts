const mockStore = new Map<string, unknown>();
jest.mock('@/db/repositories', () => ({
  getSetting: jest.fn(async (key: string, fallback: unknown) => (mockStore.has(key) ? mockStore.get(key) : fallback)),
  setSetting: jest.fn(async (key: string, value: unknown) => {
    mockStore.set(key, value);
  }),
}));

// eslint-disable-next-line import/first
import { isPersonalEmail } from '@/lib/studentEmail';
// eslint-disable-next-line import/first
import { confirmStudentCode, pendingStudentCheck, startStudentCheck, studentVerifiedAt } from '@/services/student';

const reply = (status: number, body: object) =>
  jest.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('isPersonalEmail', () => {
  it('knows Gmail, Hotmail, Yahoo and the rest, in any country', () => {
    for (const e of ['a@gmail.com', 'a@hotmail.nl', 'a@outlook.be', 'a@live.nl', 'a@yahoo.fr', 'a@icloud.com', 'a@ziggo.nl']) {
      expect(isPersonalEmail(e)).toBe(true);
    }
    expect(isPersonalEmail('a@student.uva.nl')).toBe(false);
  });
});

describe('startStudentCheck', () => {
  it('refuses a personal address without sending anything', async () => {
    const send = reply(200, { ok: true, ticket: 't' });
    expect(await startStudentCheck('jan@gmail.com', send)).toEqual({ ok: false, error: 'not-school' });
    expect(await startStudentCheck('nope', send)).toEqual({ ok: false, error: 'invalid-email' });
    expect(send).not.toHaveBeenCalled();
  });

  it('sends only the address and the language, and keeps the ticket', async () => {
    const send = reply(200, { ok: true, ticket: 'abc.1.sig' });
    expect(await startStudentCheck(' Jan@Student.UvA.nl ', send)).toEqual({ ok: true, ticket: 'abc.1.sig' });
    const [url, init] = (send as jest.Mock).mock.calls[0];
    expect(url).toBe('https://getscreenlimit.com/api/student');
    expect(JSON.parse(init.body)).toEqual({ action: 'start', email: 'jan@student.uva.nl', lang: 'en' });
    // Kept on the phone until the code is typed in, however late the mail comes.
    expect(await pendingStudentCheck()).toEqual({ ticket: 'abc.1.sig', email: 'jan@student.uva.nl' });
  });

  it('turns the server answers into plain errors', async () => {
    expect(await startStudentCheck('a@uva.nl', reply(400, { ok: false, error: 'not-school' }))).toEqual({ ok: false, error: 'not-school' });
    expect(await startStudentCheck('a@uva.nl', reply(503, { ok: false, error: 'not-configured' }))).toEqual({ ok: false, error: 'unavailable' });
    expect(await startStudentCheck('a@uva.nl', reply(429, {}))).toEqual({ ok: false, error: 'too-many' });
    expect(await startStudentCheck('a@uva.nl', reply(409, { ok: false, error: 'used' }))).toEqual({ ok: false, error: 'used' });
    const offline = jest.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(await startStudentCheck('a@uva.nl', offline)).toEqual({ ok: false, error: 'network' });
  });
});

describe('confirmStudentCode', () => {
  it('remembers the moment the code was right, and only then', async () => {
    expect(await confirmStudentCode('t', '000000', reply(400, { ok: false, error: 'wrong-code' }))).toEqual({ ok: false, error: 'wrong-code' });
    expect(await studentVerifiedAt()).toBeNull();
    expect(await confirmStudentCode('t', '123456', reply(200, { ok: true }), 1234)).toEqual({ ok: true });
    expect(await studentVerifiedAt()).toBe(1234);
    expect(await pendingStudentCheck()).toBeNull();
  });
});
