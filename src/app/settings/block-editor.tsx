import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { AppPicker, GlassCard, Icon, SettingsScreen, TextButton, Toggle } from '@/components';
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
import { useAppIcons, usePhoneApps } from '@/store/icons';
import { useUsage } from '@/store/usage';
import { requirePremium } from '@/store/premium';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { refuseLockedSchedule } from '@/services/strictGuard';
import { COOLDOWN_STEPS_MIN } from '@/lib/hardBlock';
import { tr, trCount } from '@/i18n';
import { weekdayLetter, weekdayName } from '@/lib/format';

/** Monday first, as people in NL and Flanders read a week; values are Date#getDay(). */
const DAYS = [1, 2, 3, 4, 5, 6, 0];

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

  return (
    <SettingsScreen
      backLabel={tr('Blocks')}
      title={existing ? tr('Edit block') : tr('New block')}
      subtitle={tr('Your chosen apps are blocked during this window. Calls and messages keep working.')}
      saveLabel={problem ?? tr('Save block')}
      onSave={() => void save()}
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
        <HourStepper label={tr('From')} value={draft.fromHour} onChange={(fromHour) => set({ fromHour })} />
        <HourStepper label={tr('Until')} value={draft.toHour} onChange={(toHour) => set({ toHour })} />
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {draft.fromHour === draft.toHour
            ? tr('Pick an end time')
            : draft.fromHour > draft.toHour
              ? trCount(hours, '{n} hour, through the night', '{n} hours, through the night')
              : trCount(hours, '{n} hour', '{n} hours')}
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
        <AppPicker
          apps={phoneApps}
          selected={new Set(draft.packages)}
          onToggle={(app) =>
            set({
              packages: draft.packages.includes(app.packageName)
                ? draft.packages.filter((p) => p !== app.packageName)
                : [...draft.packages, app.packageName],
            })
          }
          onToggleGroup={(apps, on) => {
            const keys = new Set(apps.map((a) => a.packageName));
            set({
              packages: on
                ? [...new Set([...draft.packages, ...keys])]
                : draft.packages.filter((p) => !keys.has(p)),
            });
          }}
          minutes={usage.today.perPackage}
          minutesSuffix={tr('today')}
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

function HourStepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (h: number) => void;
}) {
  const { c, t } = useTheme();
  const clock = `${String(value).padStart(2, '0')}:00`;
  return (
    <View style={styles.row} accessible={false}>
      <Text style={[t.bodyMedium, { flex: 1, color: c.textPrimary }]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr('{label} one hour earlier', { label })}
        onPress={() => onChange((value + 23) % 24)}
        style={[styles.step, { borderColor: c.glassBorder }]}
      >
        <Text style={[t.button, { color: c.textPrimary }]}>−</Text>
      </Pressable>
      <Text
        accessibilityLiveRegion="polite"
        style={[t.stat, { minWidth: 76, textAlign: 'center', color: c.textPrimary }]}
      >
        {clock}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr('{label} one hour later', { label })}
        onPress={() => onChange((value + 1) % 24)}
        style={[styles.step, { borderColor: c.glassBorder }]}
      >
        <Icon name="plus" size={18} color={c.textPrimary} />
      </Pressable>
    </View>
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
  step: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: space.base, paddingVertical: space.sm },
});
