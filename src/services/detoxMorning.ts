import { DETOX_TOGETHER_ENABLED } from '@/config/features';
import { getSetting, setSetting } from '@/db/repositories';
import { dayKey } from '@/lib/day';
import { MORNING_FROM_HOUR, MORNING_UNTIL_HOUR, morningNoteDue, yesterdaySummary } from '@/lib/detox';
import { notifyDetoxMorning } from '@/services/notifications';
import type { LeagueView } from '@/services/detox';
import { useDetox } from '@/store/detox';
import { tr } from '@/i18n';

/** Between two looks at the league in the morning, so app switches don't each ask the server. */
const RETRY_MS = 20 * 60_000;
let lastTry = 0;
let busy = false;

/** "Yesterday in Exam crew" / "3 of 4 kept their goal. Joris is on a 5-day streak. 🔥" */
export function morningNoteText(league: Pick<LeagueView, 'name' | 'members'>, today: string): { title: string; body: string } {
  const s = yesterdaySummary(league.members, today);
  const first =
    s.of >= 2 && s.kept === s.of
      ? tr('Everyone kept their goal: a group day. 🤝')
      : tr('{kept} of {of} kept their goal.', { kept: s.kept, of: s.of });
  const best = s.best ? ` ${tr('{name} is on a {days}-day streak. 🔥', { name: s.best.name, days: s.best.days })}` : '';
  return { title: tr('Yesterday in {league}', { league: league.name }), body: `${first}${best}` };
}

/**
 * Detox Together's morning note. There is no push server: this runs at the
 * first moments the phone is used each morning (ScreenLimit opened, or an app
 * switch the watcher sees), sends this phone's finished days, fetches the
 * league, and shows the note once, between 06:00 and 12:00. Never in the
 * evening, and never when switched off in Settings.
 */
export async function detoxMorningTick(now: Date = new Date()): Promise<void> {
  if (!DETOX_TOGETHER_ENABLED || busy) return;
  const hour = now.getHours();
  if (hour < MORNING_FROM_HOUR || hour >= MORNING_UNTIL_HOUR) return;
  if (now.getTime() - lastTry < RETRY_MS) return;
  busy = true;
  lastTry = now.getTime();
  try {
    const today = dayKey(now);
    const last = await getSetting<string | null>('detoxMorningSent', null);
    if (last === today || !(await getSetting<boolean>('detoxMorning', true))) return;
    await useDetox.getState().refresh();
    const league = useDetox.getState().league;
    if (!league || !morningNoteDue(now, last, league.members)) return;
    await setSetting('detoxMorningSent', today);
    const note = morningNoteText(league, today);
    await notifyDetoxMorning(note.title, note.body);
  } catch {
    // Offline or no notifications allowed: the league screen still shows it all.
  } finally {
    busy = false;
  }
}
