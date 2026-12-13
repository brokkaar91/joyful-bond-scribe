/**
 * Tests for the student check (server/student.js, functions/api/student.js).
 * Brevo is a fake that remembers the last mail. Run with `npm test`.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { handleStudent } from '../functions/api/student.js';
import { CODE_TTL_MS, checkTicket, isPersonalDomain, isSchoolEmail, makeTicket, newCode } from '../server/student.js';

const env = { BREVO_API_KEY: 'k', STUDENT_SECRET: 'student-secret' };
const NOW = Date.UTC(2026, 11, 13, 12);

const post = (body) =>
  new Request('https://getscreenlimit.com/api/student', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  });

function fakeBrevo(ok = true) {
  const mails = [];
  const send = async (url, init) => {
    mails.push({ url, body: JSON.parse(init.body) });
    return new Response(null, { status: ok ? 201 : 500 });
  };
  return { send, mails };
}

test('school addresses pass, personal mailboxes never do', () => {
  for (const email of ['jan@student.uva.nl', 'a@hva.nl', 'b@student.fontys.nl', 'c@student.kuleuven.be', 'd@mit.edu', 'e@ox.ac.uk', 'f@student.rocva.nl', 'g@uni-heidelberg.de']) {
    assert.equal(isSchoolEmail(email), true, email);
  }
  for (const email of ['jan@gmail.com', 'a@hotmail.nl', 'b@outlook.com', 'c@yahoo.fr', 'd@icloud.com', 'e@ziggo.nl', 'f@telenet.be', 'g@example.com', 'h@getscreenlimit.com', 'nope']) {
    assert.equal(isSchoolEmail(email), false, email);
  }
  assert.equal(isPersonalDomain('live.nl'), true);
});

test('a code is six digits', () => {
  for (let i = 0; i < 50; i++) assert.match(newCode(), /^\d{6}$/);
});

test('the ticket accepts only its own code, and only in time', async () => {
  const ticket = await makeTicket('jan@student.uva.nl', '123456', 's', NOW);
  assert.equal(ticket.includes('jan'), false);
  assert.equal(await checkTicket(ticket, '123456', 's', NOW + 60_000), 'ok');
  assert.equal(await checkTicket(ticket, '654321', 's', NOW + 60_000), 'wrong');
  assert.equal(await checkTicket(ticket, '123456', 'other', NOW + 60_000), 'wrong');
  assert.equal(await checkTicket(ticket, '123456', 's', NOW + CODE_TTL_MS + 1), 'expired');
  const [who, , sig] = ticket.split('.');
  assert.equal(await checkTicket(`${who}.${NOW + 10 * CODE_TTL_MS}.${sig}`, '123456', 's', NOW), 'wrong');
  assert.equal(await checkTicket('rubbish', '123456', 's', NOW), 'wrong');
});

test('start mails a code to a school address and verify takes it back', async () => {
  const brevo = fakeBrevo();
  const r = await handleStudent(post({ action: 'start', email: ' Jan@Student.UvA.nl ', lang: 'nl' }), env, brevo.send, NOW);
  assert.equal(r.status, 200);
  const { ticket } = await r.json();
  const mail = brevo.mails[0].body;
  assert.equal(brevo.mails[0].url, 'https://api.brevo.com/v3/smtp/email');
  assert.deepEqual(mail.to, [{ email: 'jan@student.uva.nl' }]);
  assert.equal(mail.sender.email, 'hello@getscreenlimit.com');
  const code = /(\d{6})/.exec(mail.subject)[1];
  assert.match(mail.subject, /studentencode/);

  const ok = await handleStudent(post({ action: 'verify', ticket, code }), env, brevo.send, NOW + 1000);
  assert.deepEqual(await ok.json(), { ok: true });
  const wrong = await handleStudent(post({ action: 'verify', ticket, code: code === '000000' ? '111111' : '000000' }), env, brevo.send, NOW);
  assert.deepEqual(await wrong.json(), { ok: false, error: 'wrong-code' });
  const late = await handleStudent(post({ action: 'verify', ticket, code }), env, brevo.send, NOW + CODE_TTL_MS + 1);
  assert.deepEqual(await late.json(), { ok: false, error: 'expired' });
});

test('Gmail and friends are told to use their school address, without a mail', async () => {
  const brevo = fakeBrevo();
  const r = await handleStudent(post({ action: 'start', email: 'jan@gmail.com' }), env, brevo.send, NOW);
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { ok: false, error: 'not-school' });
  assert.equal(brevo.mails.length, 0);
  const bad = await handleStudent(post({ action: 'start', email: 'not an address' }), env, brevo.send, NOW);
  assert.deepEqual(await bad.json(), { ok: false, error: 'invalid-email' });
});

test('without Brevo or a secret it says so, and Brevo failing is reported', async () => {
  const brevo = fakeBrevo();
  const off = await handleStudent(post({ action: 'start', email: 'a@uva.nl' }), {}, brevo.send, NOW);
  assert.deepEqual(await off.json(), { ok: false, error: 'not-configured' });
  const viaReferral = await handleStudent(post({ action: 'start', email: 'a@uva.nl' }), { BREVO_API_KEY: 'k', REFERRAL_SECRET: 'r' }, brevo.send, NOW);
  assert.equal(viaReferral.status, 200);
  const failing = await handleStudent(post({ action: 'start', email: 'a@uva.nl' }), env, fakeBrevo(false).send, NOW);
  assert.deepEqual(await failing.json(), { ok: false, error: 'send-failed' });
  const nonsense = await handleStudent(post({ action: 'dance' }), env, brevo.send, NOW);
  assert.equal(nonsense.status, 400);
});
