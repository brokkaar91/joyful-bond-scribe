/**
 * Detox Together endpoints (see server/detox.js for what is stored). All POST,
 * all JSON, all with `user` (the phone's anonymous RevenueCat id, never
 * stored) and `day` (today where the phone is):
 *
 *   /api/detox/preview { code }                                      → { ok, name, by, full }   (for the invite page: no user needed)
 *   /api/detox/create  { user, day, name, me: { name, age, why? } }  → { ok, league }
 *   /api/detox/join    { user, day, code, me: { name, age, why? } }  → { ok, league }
 *   /api/detox/league  { user, day, code }                           → { ok, league }
 *   /api/detox/day     { user, day, code, date, result, badges? }    → { ok }   result: "kept" | "bent"
 *   /api/detox/wave    { user, day, code, to }                       → { ok }
 *   /api/detox/wager   { user, day, code, place, does }              → { ok }   place: "first" | "last"; does: "" clears it
 *   /api/detox/round   { user, day, code }                           → { ok, league }
 *   /api/detox/leave   { user, day, code }                           → { ok }   quietly: nobody is told
 *
 * Needs the D1 binding DETOX_DB and the secret REFERRAL_SECRET; without them
 * every endpoint answers { ok: false, error: 'off' }.
 */

import {
  LEAGUE_MAX,
  LEAGUE_NAME_MAX,
  MIN_AGE,
  NAME_MAX,
  REPORT_WINDOW_DAYS,
  WAGER_MAX,
  WHY_MAX,
  cleanBadges,
  cleanText,
  daysBetween,
  isAnonymousId,
  isDayKey,
  isLeagueCode,
  leagueView,
  memberIdFor,
  mentionsMoney,
  mondayOf,
  newLeagueCode,
  plausibleToday,
  purge,
  readMember,
  shiftDay,
} from '../../server/detox.js';

/** @param {number} status @param {object} body */
function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

const bad = (error) => json(400, { ok: false, error });

/**
 * The parts every call shares: the switch, the body, who is asking and what day it is.
 * @param {Request} request @param {Record<string, any>} env @param {number} now
 */
async function start(request, env, now) {
  if (!env.DETOX_DB || !env.REFERRAL_SECRET) return { error: json(200, { ok: false, error: 'off' }) };
  const body = await request.json().catch(() => null);
  if (!body || !isAnonymousId(body.user)) return { error: bad('invalid-user') };
  if (!plausibleToday(body.day, now)) return { error: bad('invalid-day') };
  return { body, db: env.DETOX_DB, today: /** @type {string} */ (body.day) };
}

/**
 * The caller, as a member of the league in the body; also marks them seen today.
 * @param {any} body @param {any} db @param {Record<string, any>} env @param {string} today
 */
async function asMember(body, db, env, today) {
  if (!isLeagueCode(body.code)) return { error: bad('invalid-code') };
  const me = await memberIdFor(body.user, body.code, env.REFERRAL_SECRET);
  const row = await readMember(db, body.code, me);
  if (!row) return { error: json(404, { ok: false, error: 'not-a-member' }) };
  await db.prepare('UPDATE members SET last_seen_day = ? WHERE league = ? AND member = ?').bind(today, body.code, me).run();
  return { me, row };
}

/** Name, age and why for someone joining; null when something is missing or wrong. @param {any} me */
function joiner(me) {
  const name = cleanText(me?.name, NAME_MAX);
  const age = Number(me?.age);
  if (!name) return { error: 'invalid-name' };
  // 16+: the age is checked, never stored.
  if (!Number.isInteger(age) || age < MIN_AGE || age > 120) return { error: 'too-young' };
  return { name, why: cleanText(me?.why, WHY_MAX) || null };
}

/** @param {any} db @param {string} code @param {string} member @param {{ name: string, why: string | null }} who @param {string} today */
function insertMember(db, code, member, who, today) {
  return db
    .prepare('INSERT INTO members (league, member, name, why, joined_day, rounds, device_badges, last_seen_day) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(code, member, who.name, who.why, today, JSON.stringify([shiftDay(today, 1)]), '[]', today);
}

/**
 * What the invite page and "Join <name>'s league" show before joining: the
 * league's name, the name of whoever started it, and whether there is room.
 * Nothing about anyone's days.
 * @param {Request} request @param {Record<string, any>} env
 */
export async function handleDetoxPreview(request, env) {
  if (!env.DETOX_DB || !env.REFERRAL_SECRET) return json(200, { ok: false, error: 'off' });
  const body = await request.json().catch(() => null);
  if (!isLeagueCode(body?.code)) return bad('invalid-code');
  const db = env.DETOX_DB;
  const league = await db.prepare('SELECT name FROM leagues WHERE code = ?').bind(body.code).first();
  if (!league) return json(404, { ok: false, error: 'no-league' });
  const first = await db.prepare('SELECT name FROM members WHERE league = ? ORDER BY joined_day, rowid LIMIT 1').bind(body.code).first();
  const count = await db.prepare('SELECT COUNT(*) AS n FROM members WHERE league = ?').bind(body.code).first();
  return json(200, { ok: true, name: league.name, by: first?.name ?? null, full: (count?.n ?? 0) >= LEAGUE_MAX });
}

/** @param {Request} request @param {Record<string, any>} env @param {number} [now] */
export async function handleDetoxCreate(request, env, now = Date.now()) {
  const s = await start(request, env, now);
  if (s.error) return s.error;
  const { body, db, today } = s;
  const who = joiner(body.me);
  if (who.error) return bad(who.error);
  const name = cleanText(body.name, LEAGUE_NAME_MAX) || `${who.name}’s league`;
  await purge(db, today);
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newLeagueCode();
    const taken = await db.prepare('SELECT 1 FROM leagues WHERE code = ?').bind(code).first();
    if (taken) continue;
    const me = await memberIdFor(body.user, code, env.REFERRAL_SECRET);
    await db.batch([
      db.prepare("INSERT INTO leagues (code, kind, name, created_day) VALUES (?, 'detox', ?, ?)").bind(code, name, today),
      insertMember(db, code, me, /** @type {{ name: string, why: string | null }} */ (who), today),
    ]);
    return json(200, { ok: true, league: await leagueView(db, code, me, today) });
  }
  return json(200, { ok: false, error: 'unavailable' });
}

/** @param {Request} request @param {Record<string, any>} env @param {number} [now] */
export async function handleDetoxJoin(request, env, now = Date.now()) {
  const s = await start(request, env, now);
  if (s.error) return s.error;
  const { body, db, today } = s;
  if (!isLeagueCode(body.code)) return bad('invalid-code');
  const league = await db.prepare('SELECT code FROM leagues WHERE code = ?').bind(body.code).first();
  if (!league) return json(404, { ok: false, error: 'no-league' });
  const me = await memberIdFor(body.user, body.code, env.REFERRAL_SECRET);
  // Joining twice is simply being in.
  if (await readMember(db, body.code, me)) return json(200, { ok: true, league: await leagueView(db, body.code, me, today) });
  const who = joiner(body.me);
  if (who.error) return bad(who.error);
  const count = await db.prepare('SELECT COUNT(*) AS n FROM members WHERE league = ?').bind(body.code).first();
  if ((count?.n ?? 0) >= LEAGUE_MAX) return json(200, { ok: false, error: 'full' });
  await insertMember(db, body.code, me, /** @type {{ name: string, why: string | null }} */ (who), today).run();
  return json(200, { ok: true, league: await leagueView(db, body.code, me, today) });
}

/** @param {Request} request @param {Record<string, any>} env @param {number} [now] */
export async function handleDetoxLeague(request, env, now = Date.now()) {
  const s = await start(request, env, now);
  if (s.error) return s.error;
  const m = await asMember(s.body, s.db, env, s.today);
  if (m.error) return m.error;
  return json(200, { ok: true, league: await leagueView(s.db, s.body.code, m.me, s.today) });
}

/** One finished day: only "kept" or "bent", never minutes. @param {Request} request @param {Record<string, any>} env @param {number} [now] */
export async function handleDetoxDay(request, env, now = Date.now()) {
  const s = await start(request, env, now);
  if (s.error) return s.error;
  const { body, db, today } = s;
  const m = await asMember(body, db, env, today);
  if (m.error) return m.error;
  if (body.result !== 'kept' && body.result !== 'bent') return bad('invalid-result');
  if (!isDayKey(body.date)) return bad('invalid-date');
  const late = daysBetween(body.date, today);
  // Only a finished day, not long ago, and not before their first detox day.
  if (late < 1 || late > REPORT_WINDOW_DAYS || daysBetween(shiftDay(m.row.joined_day, 1), body.date) < 0) return bad('invalid-date');
  const statements = [
    db.prepare('INSERT INTO days (league, member, day, result) VALUES (?, ?, ?, ?) ON CONFLICT (league, member, day) DO UPDATE SET result = excluded.result').bind(body.code, m.me, body.date, body.result),
  ];
  const badges = cleanBadges(body.badges);
  if (badges.length > 0) statements.push(db.prepare('UPDATE members SET device_badges = ? WHERE league = ? AND member = ?').bind(JSON.stringify(badges), body.code, m.me));
  await db.batch(statements);
  return json(200, { ok: true });
}

/** One tap of encouragement; once a day per friend. @param {Request} request @param {Record<string, any>} env @param {number} [now] */
export async function handleDetoxWave(request, env, now = Date.now()) {
  const s = await start(request, env, now);
  if (s.error) return s.error;
  const { body, db, today } = s;
  const m = await asMember(body, db, env, today);
  if (m.error) return m.error;
  if (typeof body.to !== 'string' || body.to === m.me) return bad('invalid-friend');
  const friend = await readMember(db, body.code, body.to);
  if (!friend) return bad('invalid-friend');
  await db.prepare('INSERT OR IGNORE INTO waves (league, from_member, to_member, day) VALUES (?, ?, ?, ?)').bind(body.code, m.me, body.to, today).run();
  return json(200, { ok: true });
}

/** This week's wager, in words. Never money. @param {Request} request @param {Record<string, any>} env @param {number} [now] */
export async function handleDetoxWager(request, env, now = Date.now()) {
  const s = await start(request, env, now);
  if (s.error) return s.error;
  const { body, db, today } = s;
  const m = await asMember(body, db, env, today);
  if (m.error) return m.error;
  const does = cleanText(body.does, WAGER_MAX);
  if (!does) {
    await db.prepare('UPDATE leagues SET wager_place = NULL, wager_does = NULL, wager_week = NULL WHERE code = ?').bind(body.code).run();
    return json(200, { ok: true });
  }
  if (body.place !== 'first' && body.place !== 'last') return bad('invalid-place');
  if (mentionsMoney(does)) return bad('no-money');
  await db.prepare('UPDATE leagues SET wager_place = ?, wager_does = ?, wager_week = ? WHERE code = ?').bind(body.place, does, mondayOf(today), body.code).run();
  return json(200, { ok: true });
}

/** A new detox round from tomorrow. @param {Request} request @param {Record<string, any>} env @param {number} [now] */
export async function handleDetoxRound(request, env, now = Date.now()) {
  const s = await start(request, env, now);
  if (s.error) return s.error;
  const { body, db, today } = s;
  const m = await asMember(body, db, env, today);
  if (m.error) return m.error;
  const rounds = JSON.parse(m.row.rounds);
  const next = shiftDay(today, 1);
  if (!rounds.includes(next)) {
    rounds.push(next);
    await db.prepare('UPDATE members SET rounds = ? WHERE league = ? AND member = ?').bind(JSON.stringify(rounds.slice(-52)), body.code, m.me).run();
  }
  return json(200, { ok: true, league: await leagueView(db, body.code, m.me, today) });
}

/** Leave quietly: everything about you in this league is deleted at once. @param {Request} request @param {Record<string, any>} env @param {number} [now] */
export async function handleDetoxLeave(request, env, now = Date.now()) {
  const s = await start(request, env, now);
  if (s.error) return s.error;
  const { body, db } = s;
  if (!isLeagueCode(body.code)) return bad('invalid-code');
  const me = await memberIdFor(body.user, body.code, env.REFERRAL_SECRET);
  await db.batch([
    db.prepare('DELETE FROM days WHERE league = ? AND member = ?').bind(body.code, me),
    db.prepare('DELETE FROM waves WHERE league = ? AND (from_member = ? OR to_member = ?)').bind(body.code, me, me),
    db.prepare('DELETE FROM members WHERE league = ? AND member = ?').bind(body.code, me),
    db.prepare('DELETE FROM leagues WHERE code = ? AND NOT EXISTS (SELECT 1 FROM members WHERE league = ?)').bind(body.code, body.code),
  ]);
  return json(200, { ok: true });
}

/** The daily clean-up, from the Worker's cron trigger. @param {Record<string, any>} env @param {number} [now] */
export async function purgeDetox(env, now = Date.now()) {
  if (!env.DETOX_DB) return;
  await purge(env.DETOX_DB, new Date(now).toISOString().slice(0, 10));
}
