import React, { useState } from 'react';
import { Text, View } from 'react-native';

import { Icon, PrimaryButton } from '@/components';
import { deleteDeepPauseSchedule, saveDeepPauseSchedule, setDeepPauseScheduleEnabled } from '@/db/repositories';
import { tr } from '@/i18n';
import { daysLabel, type DeepPauseSchedule } from '@/lib/deepPause';
import { formatClock, formatHours, formatHour, weekdayLetter, weekdayName } from '@/lib/format';
import { canAddSchedule, canFocusFor } from '@/lib/premium';
import { momentName, morningAfter, stepHour } from '@/lib/simple';
import { startFocus } from '@/services/focus';
import { rememberFocusLength } from '@/services/focusTile';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { refuseLockedSchedule } from '@/services/strictGuard';
import { requirePremium } from '@/store/premium';
import { useTheme } from '@/theme';

import DayPicker from '../ui/DayPicker';
import { Group, GroupLabel, Quiet, Row, SwitchRow, TimeRow } from '../ui/Rows';
import Sheet from '../ui/Sheet';
import type { Now } from '../useNow';

/** A moment without a name of its own is named after its hours. */
export function momentLabel(from: number, to: number): string {
  return { night: tr('Night'), morning: tr('Morning'), afternoon: tr('Afternoon'), evening: tr('Evening') }[momentName(from, to)];
}

export function hoursLabel(s: Pick<DeepPauseSchedule, 'fromHour' | 'toHour'>): string {
  return s.fromHour === 0 && s.toHour === 24 ? tr('All day') : formatHours(s.fromHour, s.toHour);
}

/** Focus: four lengths, one tap starts; and the moments it goes on by itself. */
export default function FocusSheet({ now, onClose, onMoment, say }: { now: Now; onClose: () => void; onMoment: (id: string | null) => void; say: (text: string) => void }) {
  const { c } = useTheme();
  const [strict, setStrict] = useState(false);
  const morning = morningAfter(now.schedules, now.now);
  const minutesTo = (d: Date) => (d.getTime() - now.now.getTime()) / 60_000;
  const lengths = [
    { title: tr('15 minutes'), minutes: 15 },
    { title: tr('30 minutes'), minutes: 30 },
    { title: tr('1 hour'), minutes: 60 },
    { title: tr('Until tomorrow morning'), minutes: minutesTo(morning) },
  ];

  async function start(minutes: number) {
    if (!canFocusFor(minutes, now.entitled) && !requirePremium('focus')) return;
    onClose();
    await rememberFocusLength(minutes);
    await startFocus(minutes, undefined, strict);
    await now.reload();
  }

  async function toggle(s: DeepPauseSchedule, on: boolean) {
    if (!on && refuseLockedSchedule(s)) return;
    // Free, one moment at a time counts: a second one is Premium.
    if (on && now.schedules.some((x) => x.enabled) && !now.entitled && !requirePremium('schedules')) return;
    await setDeepPauseScheduleEnabled(s.id, on);
    await syncNativeWatchLists();
    await now.reload();
    if (on) say(tr('On. You don’t have to think about it.'));
  }

  return (
    <Sheet title="Focus" subtitle={tr('All your apps closed for a while')} onClose={onClose}>
      <Group>
        {lengths.map((l) => (
          <Row
            key={l.title}
            title={l.title}
            value={tr('until {time}', { time: formatClock(new Date(now.now.getTime() + l.minutes * 60_000)) })}
            onPress={() => void start(l.minutes)}
          />
        ))}
      </Group>
      <Group>
        <SwitchRow
          title={tr('Strict')}
          detail={tr('Can’t be stopped early')}
          value={strict}
          onChange={(on) => {
            if (on && !requirePremium('strict')) return;
            setStrict(on);
          }}
        />
      </Group>
      <GroupLabel>{tr('On by itself')}</GroupLabel>
      <Group>
        {now.schedules.map((s) => (
          <SwitchRow
            key={s.id}
            title={s.label}
            detail={`${daysLabel(s.days)}, ${hoursLabel(s)}${s.unbreakable ? ` · ${tr('strict')}` : ''}`}
            value={s.enabled}
            onChange={(on) => void toggle(s, on)}
            onPress={() => onMoment(s.id)}
          />
        ))}
        <Row
          title={tr('New moment')}
          titleColor={c.link}
          trailing={<Icon name="plus" size={21} color={c.link} />}
          onPress={() => {
            if (!canAddSchedule(now.schedules.length, now.entitled) && !requirePremium('schedules')) return;
            onMoment(null);
          }}
        />
      </Group>
    </Sheet>
  );
}

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/** One moment: from when to when, on which days, strict or not. Changes hold at once; a new one starts with "Switch on". */
export function MomentSheet({ now, id, onClose, onBack, say }: { now: Now; id: string | null; onClose: () => void; onBack: () => void; say: (text: string) => void }) {
  const saved = now.schedules.find((s) => s.id === id) ?? null;
  const [draft, setDraft] = useState<DeepPauseSchedule>(() => {
    if (saved) return saved;
    // The night first; whoever has that gets a morning to work or study.
    const night = !now.schedules.some((s) => s.fromHour > s.toHour);
    const [fromHour, toHour] = night ? [22.5, 7] : [9, 12];
    return {
      id: `moment-${Date.now()}`,
      label: momentLabel(fromHour, toHour),
      days: night ? EVERY_DAY : [1, 2, 3, 4, 5],
      fromHour,
      toHour,
      packages: now.chosen.map((a) => a.package),
      unbreakable: false,
      enabled: true,
    };
  });
  const { c, t } = useTheme();

  async function store(next: DeepPauseSchedule) {
    await saveDeepPauseSchedule(next);
    await syncNativeWatchLists();
    await now.reload();
  }

  function change(patch: Partial<DeepPauseSchedule>) {
    if (saved && refuseLockedSchedule(saved)) return;
    const next = { ...draft, ...patch };
    // Its name follows its hours, unless someone gave it a name of their own.
    if (draft.label === momentLabel(draft.fromHour, draft.toHour)) next.label = momentLabel(next.fromHour, next.toHour);
    setDraft(next);
    if (saved) void store(next);
  }

  const step = (which: 'fromHour' | 'toHour', d: 1 | -1) =>
    change({ [which]: stepHour(draft[which], d, which === 'fromHour' ? draft.toHour : draft.fromHour) });

  return (
    <Sheet title={draft.label} subtitle={daysLabel(draft.days)} onClose={onClose} onBack={onBack}>
      <View style={{ alignItems: 'center', paddingVertical: 8 }}>
        <Text adjustsFontSizeToFit numberOfLines={1} style={[t.display, { fontSize: 38, lineHeight: 46, color: c.textPrimary }]}>{hoursLabel(draft)}</Text>
      </View>
      <Group>
        <TimeRow title={tr('Closed from')} value={formatHour(draft.fromHour)} earlier={tr('Earlier')} later={tr('Later')} onStep={(d) => step('fromHour', d)} />
        <TimeRow title={tr('Open again at')} value={formatHour(draft.toHour)} earlier={tr('Earlier')} later={tr('Later')} onStep={(d) => step('toHour', d)} />
        <DayPicker days={draft.days} onChange={(days) => change({ days })} letter={weekdayLetter} name={weekdayName} />
        <SwitchRow
          title={tr('Strict')}
          detail={tr('Can’t be stopped early')}
          value={draft.unbreakable}
          onChange={(on) => {
            if (on && !requirePremium('strict')) return;
            change({ unbreakable: on });
          }}
        />
      </Group>
      {saved ? (
        <Quiet
          label={tr('Remove this moment')}
          onPress={() => {
            if (refuseLockedSchedule(saved)) return;
            void deleteDeepPauseSchedule(saved.id)
              .then(syncNativeWatchLists)
              .then(now.reload)
              .then(onBack);
          }}
        />
      ) : (
        <PrimaryButton
          label={tr('Switch on')}
          onPress={() =>
            void store(draft).then(() => {
              onBack();
              say(tr('On. You don’t have to think about it.'));
            })
          }
        />
      )}
    </Sheet>
  );
}
