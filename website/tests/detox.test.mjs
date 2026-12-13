import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import {
  handleDetoxCreate,
  handleDetoxDay,
  handleDetoxJoin,
  handleDetoxLeague,
  handleDetoxLeave,
  handleDetoxPreview,
  handleDetoxRound,
  handleDetoxWager,
  handleDetoxWave,
  purgeDetox,
} from '../functions/api/detox.js';
import { cleanText, isLeagueCode, memberIdFor, mentionsMoney, mondayOf, newLeagueCode, plausibleToday } from '../server/detox.js';
import { route } from '../worker/index.js';

const SANNE = '$RCAnonymousID:0123456789abcdef0123456789abcdef';
const JORIS = '$RCAnonymousID:fedcba9876543210fedcba9876543210';
const ALI = '$RCAnonymousID:00000000000000000000000000000001';
const TODAY = '2026-10-12';
const NOW = Date.parse(`${TODAY}T10:00:00Z`);

/** Cloudflare D1, played by an in-memory SQLite with the real migration. */
function fakeD1() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(fs.readFileSync(new URL('../migrations/0001_detox.sql', import.meta.url), 'utf8'));
  const statement = (sql, values = []) => ({
    bind: (...v) => statement(sql, v),
    first: async () => sqlite.prepare(sql).get(...values) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...values) }),
    run: async () => sqlite.prepare(sql).run(...values),
  });
  return {
    sqlite,
    prepare: (sql) => statement(sql),
    batch: async (list) => {
      sqlite.exec('BEGIN');
      try {
        for (const s of list) await s.run();
        sqlite.exec('COMMIT');
      } catch (e) {
        sqlite.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

const env = () => ({ DETOX_DB: fakeD1(), REFERRAL_SECRET: 'test-secret-that-is-long-enough' });
const req = (body) => new Request('https://getscreenlimit.com/api/detox/x', { method: 'POST', body: JSON.stringify(body) });
const call = async (handler, e, body, now = NOW) => {
  const r = await handler(req(body), e, now);
  return { status: r.status, body: await r.json() };
};

async function leagueWithTwo() {
  const e = env();
  const made = await call(handleDetoxCreate, e, { user: SANNE, day: TODAY, name: 'Exam crew', me: { name: 'Sanne', age: 19, why: 'More sleep before my exams' } });
  const code = made.body.league.code;
  await call(handleDetoxJoin, e, { user: JORIS, day: '2026-10-13', code, me: { name: 'Joris', age: 20 } }, NOW + 86_400_000);
  return { e, code };
}

test('is off without the database or the secret', async () => {
  for (const e of [{}, { DETOX_DB: fakeD1() }, { REFERRAL_SECRET: 'x' }]) {
    const r = await call(handleDetoxCreate, e, { user: SANNE, day: TODAY, me: { name: 'Sanne', age: 19 } });
    assert.deepEqual(r.body, { ok: false, error: 'off' });
  }
});

test('makes a league; the starter is in, from tomorrow, without their id ever stored', async () => {
  const e = env();
  const r = await call(handleDetoxCreate, e, { user: SANNE, day: TODAY, name: 'Exam crew', me: { name: 'Sanne', age: 19, why: 'More sleep' } });
  assert.equal(r.body.ok, true);
  const l = r.body.league;
  assert.ok(isLeagueCode(l.code));
  assert.equal(l.link, `https://getscreenlimit.com/d/${l.code}`);
  assert.equal(l.name, 'Exam crew');
  assert.equal(l.members.length, 1);
  assert.deepEqual(l.members[0], { id: l.you, name: 'Sanne', why: 'More sleep', joinedDay: TODAY, rounds: ['2026-10-13'], deviceBadges: [], results: {} });
  const dump = JSON.stringify(e.DETOX_DB.sqlite.prepare('SELECT * FROM members').all());
  assert.ok(!dump.includes('RCAnonymousID') && !dump.includes('0123456789abcdef'));
});

test('is for 16 and over, and needs a name', async () => {
  const e = env();
  assert.equal((await call(handleDetoxCreate, e, { user: SANNE, day: TODAY, me: { name: 'Sanne', age: 15 } })).body.error, 'too-young');
  assert.equal((await call(handleDetoxCreate, e, { user: SANNE, day: TODAY, me: { name: '  ', age: 18 } })).body.error, 'invalid-name');
  assert.equal(e.DETOX_DB.sqlite.prepare('SELECT COUNT(*) AS n FROM leagues').get().n, 0);
});

test('refuses a day the phone could not be on', async () => {
  const e = env();
  const r = await call(handleDetoxCreate, e, { user: SANNE, day: '2026-10-20', me: { name: 'Sanne', age: 19 } });
  assert.equal(r.body.error, 'invalid-day');
  assert.equal(plausibleToday('2026-10-11', NOW), true);
  assert.equal(plausibleToday('2026-10-13', NOW), true);
  assert.equal(plausibleToday('2026-10-14', NOW), false);
});

test('a friend joins with the code a day later, once, and their detox starts the day after', async () => {
  const { e, code } = await leagueWithTwo();
  const again = await call(handleDetoxJoin, e, { user: JORIS, day: '2026-10-13', code, me: { name: 'Joris', age: 20 } }, NOW + 86_400_000);
  assert.equal(again.body.league.members.length, 2);
  const joris = again.body.league.members.find((m) => m.name === 'Joris');
  assert.equal(joris.joinedDay, '2026-10-13');
  assert.deepEqual(joris.rounds, ['2026-10-14']);
  assert.equal(joris.why, undefined);
  assert.equal((await call(handleDetoxJoin, e, { user: ALI, day: TODAY, code: 'ABCDEFGH', me: { name: 'Ali', age: 20 } })).status, 404);
});

test('holds six at most', async () => {
  const e = env();
  const code = (await call(handleDetoxCreate, e, { user: SANNE, day: TODAY, me: { name: 'Sanne', age: 19 } })).body.league.code;
  for (let i = 2; i <= 6; i++) {
    const user = `$RCAnonymousID:${String(i).padStart(32, '0')}`;
    assert.equal((await call(handleDetoxJoin, e, { user, day: TODAY, code, me: { name: `F${i}`, age: 30 } })).body.ok, true);
  }
  const r = await call(handleDetoxJoin, e, { user: `$RCAnonymousID:${'9'.repeat(32)}`, day: TODAY, code, me: { name: 'Seven', age: 30 } });
  assert.deepEqual(r.body, { ok: false, error: 'full' });
});

test('takes only "kept" or "bent" for a finished day of the detox, never minutes', async () => {
  const { e, code } = await leagueWithTwo();
  const day = (date, result, now = Date.parse('2026-10-16T10:00:00Z')) => call(handleDetoxDay, e, { user: JORIS, day: '2026-10-16', code, date, result, minutes: 93 }, now);
  assert.equal((await day('2026-10-14', 'kept')).body.ok, true);
  assert.equal((await day('2026-10-15', 'bent')).body.ok, true);
  assert.equal((await day('2026-10-15', 'kept')).body.ok, true, 'a day can be put right');
  assert.equal((await day('2026-10-16', 'kept')).body.error, 'invalid-date', 'today is still running');
  assert.equal((await day('2026-10-13', 'kept')).body.error, 'invalid-date', 'before day 1');
  assert.equal((await day('2026-10-14', 'great')).body.error, 'invalid-result');
  const stored = e.DETOX_DB.sqlite.prepare('SELECT * FROM days').all();
  assert.deepEqual(stored.map((d) => [d.day, d.result]), [['2026-10-14', 'kept'], ['2026-10-15', 'kept']]);
  // No minutes are stored: no column for them, and the 93 sent along is in no field (a random id or time may contain the digits).
  assert.ok(stored.every((d) => !Object.keys(d).some((k) => /minute/i.test(k)) && !Object.values(d).some((v) => v === 93 || v === '93')));
  const view = await call(handleDetoxLeague, e, { user: SANNE, day: '2026-10-16', code }, Date.parse('2026-10-16T10:00:00Z'));
  assert.deepEqual(view.body.league.members.find((m) => m.name === 'Joris').results, { '2026-10-14': 'kept', '2026-10-15': 'kept' });
});

test('only members see the league', async () => {
  const { e, code } = await leagueWithTwo();
  const r = await call(handleDetoxLeague, e, { user: ALI, day: TODAY, code });
  assert.deepEqual([r.status, r.body.error], [404, 'not-a-member']);
});

test('a wave reaches the friend, once a day', async () => {
  const { e, code } = await leagueWithTwo();
  const view = (await call(handleDetoxLeague, e, { user: JORIS, day: TODAY, code })).body.league;
  const sanne = view.members.find((m) => m.name === 'Sanne').id;
  assert.equal((await call(handleDetoxWave, e, { user: JORIS, day: TODAY, code, to: sanne })).body.ok, true);
  assert.equal((await call(handleDetoxWave, e, { user: JORIS, day: TODAY, code, to: sanne })).body.ok, true);
  assert.equal((await call(handleDetoxWave, e, { user: JORIS, day: TODAY, code, to: view.you })).body.error, 'invalid-friend');
  const mine = (await call(handleDetoxLeague, e, { user: SANNE, day: TODAY, code })).body.league.waves;
  assert.deepEqual(mine, [{ from: view.you, day: TODAY }]);
});

test('a wager is words for this week, never money', async () => {
  const { e, code } = await leagueWithTwo();
  assert.equal((await call(handleDetoxWager, e, { user: SANNE, day: TODAY, code, place: 'last', does: 'buys the coffee' })).body.ok, true);
  let league = (await call(handleDetoxLeague, e, { user: JORIS, day: TODAY, code })).body.league;
  assert.deepEqual(league.wager, { place: 'last', does: 'buys the coffee' });
  for (const does of ['pays €5', 'pays 10 euro', 'gives money', 'stuurt een tikkie']) {
    assert.equal((await call(handleDetoxWager, e, { user: SANNE, day: TODAY, code, place: 'last', does })).body.error, 'no-money', does);
  }
  // Next week, last week's wager is gone.
  league = (await call(handleDetoxLeague, e, { user: JORIS, day: '2026-10-19', code }, Date.parse('2026-10-19T10:00:00Z'))).body.league;
  assert.equal(league.wager, null);
  // …but Monday's finale still sees it.
  assert.deepEqual(league.lastWager, { place: 'last', does: 'buys the coffee' });
});

test('a new round starts tomorrow', async () => {
  const { e, code } = await leagueWithTwo();
  const r = await call(handleDetoxRound, e, { user: SANNE, day: '2026-10-20', code }, Date.parse('2026-10-20T10:00:00Z'));
  assert.deepEqual(r.body.league.members.find((m) => m.name === 'Sanne').rounds, ['2026-10-13', '2026-10-21']);
});

test('leaving deletes everything about you at once, and an empty league too', async () => {
  const { e, code } = await leagueWithTwo();
  await call(handleDetoxDay, e, { user: JORIS, day: '2026-10-16', code, date: '2026-10-14', result: 'kept' }, Date.parse('2026-10-16T10:00:00Z'));
  await call(handleDetoxLeave, e, { user: JORIS, day: TODAY, code });
  const db = e.DETOX_DB.sqlite;
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM members').get().n, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM days').get().n, 0);
  await call(handleDetoxLeave, e, { user: SANNE, day: TODAY, code });
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM leagues').get().n, 0);
});

test('forgets someone after 30 days without a sign of life, then the empty league', async () => {
  const { e, code } = await leagueWithTwo();
  await call(handleDetoxLeague, e, { user: JORIS, day: '2026-11-11', code }, Date.parse('2026-11-11T10:00:00Z'));
  await purgeDetox(e, Date.parse('2026-11-12T03:23:00Z'));
  const db = e.DETOX_DB.sqlite;
  assert.deepEqual(db.prepare('SELECT name FROM members').all().map((m) => m.name), ['Joris']);
  await purgeDetox(e, Date.parse('2026-12-11T03:23:00Z'));
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM leagues').get().n, 0);
});

test('each league gets its own id for a person', async () => {
  const a = await memberIdFor(SANNE, 'ABCDEFGH', 'secret');
  assert.equal(a, await memberIdFor(SANNE, 'ABCDEFGH', 'secret'));
  assert.notEqual(a, await memberIdFor(SANNE, 'ABCDEFGJ', 'secret'));
  assert.notEqual(a, await memberIdFor(JORIS, 'ABCDEFGH', 'secret'));
});

test('helpers: codes, clean text, money, Mondays', () => {
  for (let i = 0; i < 50; i++) assert.ok(isLeagueCode(newLeagueCode()));
  assert.equal(cleanText('  Hi\n\tthere\u200b ', 24), 'Hi there');
  assert.equal(cleanText('x'.repeat(40), 24).length, 24);
  assert.equal(mentionsMoney('buys the coffee'), false);
  assert.equal(mentionsMoney('does the dishes for 3 days'), false);
  assert.equal(mentionsMoney('pays $20'), true);
  assert.equal(mondayOf('2026-10-18'), '2026-10-12');
  assert.equal(mondayOf('2026-10-12'), '2026-10-12');
});

test('the worker routes the endpoints, POST only', async () => {
  const e = env();
  const r = await route(new Request('https://getscreenlimit.com/api/detox/create', { method: 'POST', body: JSON.stringify({ user: SANNE, day: new Date().toISOString().slice(0, 10), me: { name: 'Sanne', age: 19 } }) }), e);
  assert.equal((await r.json()).ok, true);
  const get = await route(new Request('https://getscreenlimit.com/api/detox/league'), e);
  assert.equal(get.status, 405);
});

test('the invite page sees only the league’s name, who started it and whether there is room', async () => {
  const { e, code } = await leagueWithTwo();
  const r = await call(handleDetoxPreview, e, { code });
  assert.deepEqual(r.body, { ok: true, name: 'Exam crew', by: 'Sanne', full: false });
  assert.equal((await call(handleDetoxPreview, e, { code: 'ABCDEFGH' })).status, 404);
  assert.equal((await call(handleDetoxPreview, e, { code: 'nope' })).body.error, 'invalid-code');
});
