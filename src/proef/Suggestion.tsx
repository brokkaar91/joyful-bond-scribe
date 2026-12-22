import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassButton, PrimaryButton } from '@/components';
import { getSetting, saveDeepPauseSchedule, setSetting } from '@/db/repositories';
import { tr } from '@/i18n';
import { dayKey } from '@/lib/day';
import { formatClock, formatHour, formatMinutes } from '@/lib/format';
import { canAddSchedule } from '@/lib/premium';
import {
  LESS_MINUTES,
  NO_SUGGESTIONS,
  answered,
  coversLate,
  easierSuggestion,
  kindAllowed,
  maySuggest,
  nightSuggestion,
  pastNights,
  stillOpen,
  type Suggestion,
  type SuggestionState,
} from '@/lib/suggest';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import * as systemUsage from '@/services/usage';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';

import { setGrant } from './actions';
import { GROUP } from './ui/colors';
import type { Now } from './useNow';

const KEY = 'trial.suggestion';
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const NIGHT = { fromHour: 23, toHour: 7 };

/** Looked for once a day at most; reading seven nights of the log is not free. */
let lookedOn = '';

type Shown = { what: Suggestion; /** Made up, from the button on the Trial card. */ example: boolean };

/** The suggestion for the home screen of both versions, and what yes and no do. */
export function useSuggestion(now: Now, say: (text: string) => void) {
  const [shown, setShown] = useState<Shown | null>(null);
  const timers = useSettings((s) => s.appTimers);
  const latest = useRef(now);
  latest.current = now;

  const look = useCallback(async () => {
    const n = latest.current;
    const at = new Date();
    const packages = n.chosen.map((a) => a.package);
    const limits = useSettings.getState().appTimers;
    const state = { ...NO_SUGGESTIONS, ...(await getSetting<Partial<SuggestionState>>(KEY, {})) };
    const open = stillOpen(state, at, limits, n.schedules, packages);
    if (open) return setShown({ what: open, example: false });
    setShown((s) => (s?.example ? s : null));
    if (!maySuggest(state, at.getTime()) || lookedOn === dayKey(at) || packages.length === 0) return;
    lookedOn = dayKey(at);
    let found: Suggestion | null = null;
    if (kindAllowed(state, 'night', at.getTime()) && canAddSchedule(n.schedules.length, n.entitled)) {
      const nights = pastNights(at);
      const log = await systemUsage.intervalsBetween(nights[nights.length - 1]!.from, nights[0]!.to);
      found = nightSuggestion(log, packages, n.schedules, at);
    }
    if (!found && kindAllowed(state, 'easier', at.getTime())) {
      found = easierSuggestion(await systemUsage.daysSince(useSettings.getState().startedAt, 7), packages, limits);
    }
    if (!found) return;
    await setSetting(KEY, { ...state, shownAt: at.getTime(), open: found });
    setShown({ what: found, example: false });
  }, []);

  // Once the screen knows its apps and moments, and again when one of them changes.
  const { ready, chosen, schedules } = now;
  useEffect(() => {
    if (ready) void look().catch(() => undefined);
  }, [ready, look, chosen, schedules, timers]);

  /** From the Trial card: one to look at, the two kinds in turn. */
  const example = useCallback(() => {
    const n = latest.current;
    const limits = useSettings.getState().appTimers;
    const first = n.chosen[0];
    if (!first) return say(tr('Choose an app first.'));
    const roomy = n.chosen.find((a) => (limits[a.package] ?? 0) > LESS_MINUTES);
    const night = !coversLate(n.schedules);
    setShown((s) => {
      const easier = roomy && (s?.what.kind === 'night' || !night);
      const from = roomy ? (limits[roomy.package] ?? 0) : 0;
      return {
        example: true,
        what: easier
          ? { kind: 'easier', packageName: roomy.package, from, to: from - LESS_MINUTES }
          : { kind: 'night', packageName: first.package, until: new Date().setHours(0, 40, 0, 0), nights: 3 },
      };
    });
  }, [say]);

  async function answer(yes: boolean) {
    if (!shown) return;
    const { what, example: made } = shown;
    setShown(null);
    if (!made) {
      const state = { ...NO_SUGGESTIONS, ...(await getSetting<Partial<SuggestionState>>(KEY, {})) };
      await setSetting(KEY, answered(state, yes, Date.now()));
    }
    if (!yes) return;
    if (what.kind === 'night') {
      await saveDeepPauseSchedule({
        id: `moment-${Date.now()}`,
        label: tr('Night'),
        days: EVERY_DAY,
        ...NIGHT,
        packages: now.chosen.map((a) => a.package),
        unbreakable: false,
        enabled: true,
      });
      await syncNativeWatchLists();
      say(tr('Done. Every day at {time}.', { time: formatHour(NIGHT.fromHour) }));
    } else {
      await setGrant(what.packageName, what.to);
      say(tr('Done. {app} now gets {time} a day.', { app: nameIn(now, what), time: formatMinutes(what.to) }));
    }
    await now.reload();
  }

  return { shown, answer, example };
}

const nameIn = (now: Now, s: Suggestion) => now.chosen.find((a) => a.package === s.packageName)?.label ?? '';

export function SuggestionCard({ now, shown, onAnswer }: { now: Now; shown: Shown; onAnswer: (yes: boolean) => void }) {
  const { what } = shown;
  const app = nameIn(now, what);
  const fact =
    what.kind === 'easier'
      ? tr('You stay well under your time on {app}.', { app })
      : what.until !== null
        ? tr('Last night you were on {app} until {time}.', { app, time: formatClock(new Date(what.until)) })
        : tr('You were on {app} after 23:00 on {n} nights this week.', { app, n: what.nights });
  const offer =
    what.kind === 'easier'
      ? tr('Shall I take {n} minutes off?', { n: what.from - what.to })
      : tr('Shall I close your apps at {time}?', { time: formatHour(NIGHT.fromHour) });
  return (
    <AskCard
      example={shown.example}
      text={`${fact} ${offer}`}
      yes={what.kind === 'night' ? tr('Yes, every day') : tr('Yes, do that')}
      onAnswer={onAnswer}
    />
  );
}

/** One question on the home screen, with No and Yes. */
export function AskCard({ text, yes, example = false, onAnswer }: { text: string; yes: string; example?: boolean; onAnswer: (yes: boolean) => void }) {
  const { c, t } = useTheme();
  return (
    <View style={[styles.card, { borderColor: c.accentBorder }]}>
      {example ? <Text style={[t.caption, { color: c.textMuted }]}>{tr('Example')}</Text> : null}
      <Text style={[t.heading, { color: c.textPrimary }]}>{text}</Text>
      <View style={styles.buttons}>
        <View style={{ flex: 1 }}>
          <GlassButton label={tr('No')} onPress={() => onAnswer(false)} />
        </View>
        <View style={{ flex: 2 }}>
          <PrimaryButton label={yes} onPress={() => onAnswer(true)} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, padding: space.base, borderRadius: 22, borderWidth: 1, backgroundColor: GROUP },
  buttons: { flexDirection: 'row', gap: space.sm },
});
