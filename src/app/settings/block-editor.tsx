import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { DayRing, GlassCard, RankedAppList, SettingsScreen, TextButton, TimeWheels, Toggle } from '@/components';
import {
  deleteDeepPauseSchedule,
  listDeepPauseSchedules,
  saveDeepPauseSchedule,
} from '@/db/repositories';
import {
  daysLabel,
  SCHEDULE_TEMPLATES,
  scheduleProblem,
  windowHours,
  type DeepPauseSchedule,
} from '@/lib/deepPause';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { groupFor } from '@/lib/appGroups';
import { useAppIcons, usePhoneApps } from '@/store/icons';
import { useRankedApps } from '@/store/rankedApps';
import { useUsage } from '@/store/usage';
import { requirePremium } from '@/store/premium';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { refuseLockedSchedule } from '@/services/strictGuard';
import { COOLDOWN_STEPS_MIN } from '@/lib/hardBlock';
import { tr, trCount } from '@/i18n';
import { weekdayLetter, weekdayName } from '@/lib/format';

/** Monday first, as people in NL and Flanders read a week; values are Date#getDay(). */
const DAYS = [1, 2, 3, 4, 5, 6, 0];

const clock = (h: number) => `${String(h).padStart(2, '0')}:00`;

/** The window as parts of one day bar (0–24); a night window is two parts. */
function dayParts(from: number, to: number): { from: number; to: number }[] {
  if (from === to) return [];
  return from < to ? [{ from, to }] : [{ from: 0, to }, { from, to: 24 }].filter((p) => p.to > p.from);
}

/**
 * Create or edit a block (v2): when it runs, on which days, and which apps it
 * covers. Stored as a Deep Pause schedule, which the pause decision already
 * reads. Loosening rules for strict blocks still lives in Hard block.
 */
export default function BlockEditor() {
  const { c, t } = useTheme();
  const params = useLocalSearchParams<{ id?: string; template?: string }>();
  const usage = useUsage();
  // Any app on the phone can go in a block, not only the chosen ones.
  const phoneApps = usePhoneApps(usage.apps);
  const chosen = usage.apps.filter((a) => a.selected);

  const template =
    params.template && params.template in SCHEDULE_TEMPLATES
      ? SCHEDULE_TEMPLATES[params.template as keyof typeof SCHEDULE_TEMPLATES]
      : null;

  const [existing, setExisting] = useState(false);
  // The block as stored, so a running strict block is judged by what holds.
  const [saved, setSaved] = useState<DeepPauseSchedule | null>(null);
  const [draft, setDraft] = useState<DeepPauseSchedule>({
    id: params.id ?? `block-${Date.now()}`,
    label: template?.label ?? '',
    days: template?.days ?? [1, 2, 3, 4, 5],
    fromHour: template?.fromHour ?? 9,
    toHour: template?.toHour ?? 17,
    packages: chosen.map((a) => a.package),
    unbreakable: false,
    enabled: true,
  });

  useEffect(() => {
    if (!params.id) return;
    void listDeepPauseSchedules().then((all) => {
      const found = all.find((s) => s.id === params.id);
      if (found) {
        setDraft(found);
        setSaved(found);
        setExisting(true);
      }
    });
  }, [params.id]);

  // Back from choosing apps for the first time: a new block takes them on.
  const chosenKey = chosen.map((a) => a.package).join(',');
  useEffect(() => {
    if (existing || !chosenKey) return;
    setDraft((d) => (d.packages.length > 0 ? d : { ...d, packages: chosenKey.split(',') }));
  }, [chosenKey, existing]);

  // A template blocks whole groups (social media, video, games…) on top of
  // the chosen apps, once the phone's app list has loaded.
  const categories = useAppIcons((st) => st.categories);
  const groupsApplied = useRef(false);
  useEffect(() => {
    if (!template || existing || groupsApplied.current || phoneApps.length === 0) return;
    groupsApplied.current = true;
    const inGroups = phoneApps
      .filter((app) => (template.groups as string[]).includes(groupFor(app.packageName, categories[app.packageName])))
      .map((app) => app.packageName);
    setDraft((d) => ({ ...d, packages: [...new Set([...d.packages, ...inGroups])] }));
  }, [template, existing, phoneApps, categories]);

  // The apps by relevance, as in setup (Geoff, 2026-10-13).
  const ranked = useRankedApps(phoneApps);

  const problem = scheduleProblem(draft);
  const set = (patch: Partial<DeepPauseSchedule>) => setDraft((d) => ({ ...d, ...patch }));

  async function save() {
    if (problem) return;
    // A running strict block keeps its stored shape until it ends.
    if (saved && refuseLockedSchedule(saved)) return;
    await saveDeepPauseSchedule({ ...draft, label: draft.label.trim() });
    await syncNativeWatchLists();
    router.back();
  }

  function remove() {
    if (saved && refuseLockedSchedule(saved)) return;
    Alert.alert(tr('Delete this block?'), draft.label, [
      { text: tr('Keep it'), style: 'cancel' },
      {
        text: tr('Delete'),
        style: 'destructive',
        onPress: () => {
          void deleteDeepPauseSchedule(draft.id)
            .then(syncNativeWatchLists)
            .then(() => router.back());
        },
      },
    ]);
  }

  const hours = windowHours(draft.fromHour, draft.toHour);
  const coverPct = Math.round((hours / 24) * 100);

  return (
    <SettingsScreen help="blockEditor"
      backLabel={tr('Blocks')}
      title={existing ? tr('Edit block') : tr('New block')}
      subtitle={tr('Your chosen apps are blocked during this window. Calls and messages keep working.')}
      saveLabel={problem ?? tr('Save block')}
      onSave={() => void save()}
    >
      {/* BV5b (Geoff, 2026-10-13): the block at a glance, with how much of the day it covers. */}
      <View
        accessible
        accessibilityLabel={
          draft.fromHour === draft.toHour
            ? tr('Pick an end time')
            : tr('{from} to {to}, {days}. This block covers {n} hours, {pct} percent of the day.', {
                from: clock(draft.fromHour),
                to: clock(draft.toHour),
                days: daysLabel(draft.days),
                n: hours,
                pct: coverPct,
              })
        }
        style={[styles.hero, { borderColor: c.violetBorder, backgroundColor: c.violetTint }]}
      >
        <DayRing
          compact
          size={112}
          nowHour={0}
          segments={dayParts(draft.fromHour, draft.toHour).map((p) => ({ ...p, color: c.accent }))}
          centerTop={draft.fromHour === draft.toHour ? '–' : trCount(hours, '{n} h', '{n} h')}
          centerBottom={draft.fromHour === draft.toHour ? '' : `${coverPct}%`}
          label=""
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[t.label, { color: c.textSecondary }]}>{tr('The shield is up')}</Text>
          <Text style={[t.title, { fontSize: 28, lineHeight: 34, color: c.textPrimary }]}>
            {clock(draft.fromHour)}
            <Text style={[t.body, { fontSize: 17, color: c.textSecondary }]}>{` ${tr('to')} `}</Text>
            {clock(draft.toHour)}
          </Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {draft.fromHour > draft.toHour
              ? tr('{days} · through the night', { days: daysLabel(draft.days) })
              : daysLabel(draft.days)}
          </Text>
        </View>
      </View>

      <GlassCard style={styles.card}>
        <Text nativeID="block-name" style={[t.label, { color: c.textSecondary }]}>{tr('Name')}</Text>
        <TextInput
          accessibilityLabelledBy="block-name"
          value={draft.label}
          onChangeText={(label) => set({ label })}
          placeholder={tr('Bedtime, Study, Deep work…')}
          placeholderTextColor={c.textMuted}
          maxLength={32}
          style={[t.body, styles.input, { color: c.textPrimary, borderColor: c.glassBorder }]}
        />
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textSecondary }]}>{tr('Change the times')}</Text>
        <TimeWheels from={draft.fromHour} to={draft.toHour} onChange={(fromHour, toHour) => set({ fromHour, toHour })} />
        {draft.fromHour === draft.toHour ? (
          <Text style={[t.caption, { color: c.amber }]}>{tr('Pick an end time')}</Text>
        ) : null}
        <View accessibilityRole="none" style={styles.days}>
          {DAYS.map((d) => {
            const on = draft.days.includes(d);
            return (
              <Pressable
                key={d}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={weekdayName(d)}
                hitSlop={4}
                onPress={() =>
                  set({ days: on ? draft.days.filter((x) => x !== d) : [...draft.days, d] })
                }
                style={[
                  styles.day,
                  { backgroundColor: on ? c.accent : 'rgba(255,255,255,0.08)' },
                ]}
              >
                <Text style={[t.button, { fontSize: 14, color: on ? c.textOnAccent : c.textSecondary }]}>
                  {weekdayLetter(d)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </GlassCard>

      <Text style={[t.label, { color: c.textSecondary }]}>{tr('Apps')}</Text>
      {phoneApps.length === 0 ? (
        <TextButton label={tr('Choose apps')} onPress={() => router.push('/settings/apps')} />
      ) : (
        <RankedAppList
          apps={ranked}
          selected={new Set(draft.packages)}
          onToggle={(pkg) =>
            set({
              packages: draft.packages.includes(pkg) ? draft.packages.filter((p) => p !== pkg) : [...draft.packages, pkg],
            })
          }
        />
      )}

      <GlassCard style={[styles.card, styles.row]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('Strict')}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {tr('A firm block instead of a choice. Opening early stays possible, after a {minutes}-minute wait.', { minutes: COOLDOWN_STEPS_MIN[0] })}
          </Text>
        </View>
        <Toggle
          value={draft.unbreakable}
          onChange={(unbreakable) => {
            if (unbreakable && !requirePremium('strict')) return;
            set({ unbreakable });
          }}
          label={tr('Strict')}
        />
      </GlassCard>

      {existing ? <TextButton label={tr('Delete this block')} onPress={remove} /> : null}
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  input: {
    minHeight: MIN_TOUCH,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: space.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.base, padding: space.base, borderRadius: 28, borderWidth: 1 },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: space.base, paddingVertical: space.sm },
});
