import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { AppIcon, AppName, Chip, GlassButton, GlassCard, RankedAppList, SettingsScreen, TextButton, TimeWheels, Toggle } from '@/components';
import {
  deleteDeepPauseSchedule,
  listDeepPauseSchedules,
  saveDeepPauseSchedule,
} from '@/db/repositories';
import {
  SCHEDULE_TEMPLATES,
  scheduleProblem,
  windowHours,
  type DeepPauseSchedule,
} from '@/lib/deepPause';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { groupFor } from '@/lib/appGroups';
import { appName } from '@/lib/appName';
import { activeApps } from '@/lib/premium';
import { useAppIcons, usePhoneApps } from '@/store/icons';
import { useRankedApps } from '@/store/rankedApps';
import { useUsage } from '@/store/usage';
import { requirePremium, usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { refuseLockedSchedule } from '@/services/strictGuard';
import { COOLDOWN_STEPS_MIN } from '@/lib/hardBlock';
import { tr, trCount } from '@/i18n';
import { formatMinutes, weekdayLetter, weekdayName } from '@/lib/format';

/** Monday first, as people in NL and Flanders read a week; values are Date#getDay(). */
const DAYS = [1, 2, 3, 4, 5, 6, 0];

/**
 * Create or edit a block (v2): when it runs, on which days, and which apps it
 * covers. Stored as a Deep Pause schedule, which the pause decision already
 * reads. Loosening rules for strict blocks still lives in Hard block. Free, it
 * closes the one free app; other apps in it wait for Premium.
 */
export default function BlockEditor() {
  const { c, t } = useTheme();
  const params = useLocalSearchParams<{ id?: string; template?: string }>();
  const usage = useUsage();
  // Any app on the phone can go in a block, not only the chosen ones.
  const phoneApps = usePhoneApps(usage.apps);
  const chosen = usage.apps.filter((a) => a.selected);
  const entitled = usePremium((s) => s.entitled);
  const before = useSettings((s) => s.baseline?.perAppDailyMinutes);
  const freePick = useSettings((s) => s.freeApp);
  const paused = activeApps(usage.apps, entitled, before ?? {}, freePick);
  const freeApp = entitled ? undefined : usage.apps.find((a) => paused.has(a.package) && a.category !== 'ai');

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
  // the chosen apps, once the phone's app list has loaded. Not on the free
  // version: apps nobody saw or picked would start closing with Premium.
  const categories = useAppIcons((st) => st.categories);
  const groupsApplied = useRef(false);
  useEffect(() => {
    if (!template || existing || !entitled || groupsApplied.current || phoneApps.length === 0) return;
    groupsApplied.current = true;
    const inGroups = phoneApps
      .filter((app) => (template.groups as string[]).includes(groupFor(app.packageName, categories[app.packageName])))
      .map((app) => app.packageName);
    setDraft((d) => ({ ...d, packages: [...new Set([...d.packages, ...inGroups])] }));
  }, [template, existing, entitled, phoneApps, categories]);

  // The apps by relevance, as in setup (Geoff, 2026-10-13).
  const ranked = useRankedApps(phoneApps);

  // Free, the block closes the free app, whatever else is in it.
  const packages = entitled ? draft.packages : freeApp ? [...new Set([...draft.packages, freeApp.package])] : [];
  const problem = scheduleProblem({ ...draft, packages });
  const [touched, setTouched] = useState(false);
  const set = (patch: Partial<DeepPauseSchedule>) => {
    setTouched(true);
    setDraft((d) => ({ ...d, ...patch }));
  };

  async function save() {
    if (problem) return;
    // A running strict block keeps its stored shape until it ends.
    if (saved && refuseLockedSchedule(saved)) return;
    await saveDeepPauseSchedule({ ...draft, packages, label: draft.label.trim() });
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
  // The wheels take their place from the first value they get. Shown before the
  // block was read, they stood at 9:00 to 17:00 for a block from 22:30 to 7:00.
  const ready = !params.id || saved !== null;

  return (
    <SettingsScreen help="blockEditor"
      backLabel={tr('Blocks')}
      title={existing ? tr('Edit block') : tr('New block')}
      subtitle={
        freeApp
          ? tr('{app} is closed during this window. Calls and messages keep working.', { app: appName(freeApp.package, freeApp.label) })
          : tr('Your chosen apps are blocked during this window. Calls and messages keep working.')
      }
      saveLabel={problem ?? tr('Save block')}
      onSave={() => void save()}
      // A new block that is still complete nonsense (no name yet) is just left.
      unsaved={!problem && (saved ? JSON.stringify(draft) !== JSON.stringify(saved) : touched)}
    >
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
        <Text style={[t.label, { color: c.textSecondary }]}>{tr('When')}</Text>
        {ready ? (
          <TimeWheels from={draft.fromHour} to={draft.toHour} onChange={(fromHour, toHour) => set({ fromHour, toHour })} />
        ) : (
          <View style={styles.wheelsPlace} />
        )}
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {draft.fromHour === draft.toHour
            ? tr('Pick an end time')
            : draft.fromHour > draft.toHour
              ? tr('{length}, through the night', { length: formatMinutes(hours * 60) })
              : formatMinutes(hours * 60)}
        </Text>
        <View accessibilityRole="none" style={styles.days}>
          {DAYS.map((d) => {
            const on = draft.days.includes(d);
            return (
              <Pressable
                key={d}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={weekdayName(d)}
                hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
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
      {freeApp ? (
        <GlassCard style={styles.card}>
          <View style={styles.row}>
            <AppIcon packageName={freeApp.package} label={appName(freeApp.package, freeApp.label)} size={44} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppName packageName={freeApp.package} label={appName(freeApp.package, freeApp.label)} style={[t.heading, { color: c.textPrimary }]} />
              <Text style={[t.caption, { color: c.textSecondary }]}>
                {packages.length > 1
                  ? trCount(packages.length - 1, 'Your free app. {n} other app in this block waits for Premium.', 'Your free app. {n} other apps in this block wait for Premium.')
                  : tr('Your free app. With Premium a block closes every app you want.')}
              </Text>
            </View>
          </View>
          <GlassButton label={tr('Close more apps')} onPress={() => requirePremium('apps')} />
          <TextButton label={tr('Choose another app')} onPress={() => router.push('/settings/apps')} />
        </GlassCard>
      ) : phoneApps.length === 0 || !entitled ? (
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
          <View style={[styles.row, { gap: space.sm }]}>
            <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('Strict')}</Text>
            {!entitled ? <Chip label={tr('Premium')} tone="tint" /> : null}
          </View>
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
  // The seven share the width, so they never touch on a narrow phone.
  days: { flexDirection: 'row', justifyContent: 'space-between', gap: 5 },
  day: { flex: 1, maxWidth: 44, aspectRatio: 1, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  wheelsPlace: { height: 226 },
  list: { paddingHorizontal: space.base, paddingVertical: space.sm },
});
