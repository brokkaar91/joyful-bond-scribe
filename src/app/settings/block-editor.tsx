import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { AppIcon, GlassCard, Icon, SettingsScreen, TextButton, Toggle } from '@/components';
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
import { useUsage } from '@/store/usage';
import { requirePremium } from '@/store/premium';
import { MIN_TOUCH, space, useTheme } from '@/theme';

/** Monday first, as people in NL and Flanders read a week; values are Date#getDay(). */
const DAYS = [
  { day: 1, short: 'M', name: 'Monday' },
  { day: 2, short: 'T', name: 'Tuesday' },
  { day: 3, short: 'W', name: 'Wednesday' },
  { day: 4, short: 'T', name: 'Thursday' },
  { day: 5, short: 'F', name: 'Friday' },
  { day: 6, short: 'S', name: 'Saturday' },
  { day: 0, short: 'S', name: 'Sunday' },
];

/**
 * Create or edit a block (v2): when it runs, on which days, and which apps it
 * covers. Stored as a Deep Pause schedule, which the pause decision already
 * reads. Loosening rules for strict blocks still lives in Hard block.
 */
export default function BlockEditor() {
  const { c, t } = useTheme();
  const params = useLocalSearchParams<{ id?: string; template?: string }>();
  const usage = useUsage();
  const chosen = usage.apps.filter((a) => a.selected);

  const template =
    params.template && params.template in SCHEDULE_TEMPLATES
      ? SCHEDULE_TEMPLATES[params.template as keyof typeof SCHEDULE_TEMPLATES]
      : null;

  const [existing, setExisting] = useState(false);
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
        setExisting(true);
      }
    });
  }, [params.id]);

  const problem = scheduleProblem(draft);
  const set = (patch: Partial<DeepPauseSchedule>) => setDraft((d) => ({ ...d, ...patch }));

  async function save() {
    if (problem) return;
    await saveDeepPauseSchedule({ ...draft, label: draft.label.trim() });
    router.back();
  }

  function remove() {
    Alert.alert('Delete this block?', draft.label, [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void deleteDeepPauseSchedule(draft.id).then(() => router.back());
        },
      },
    ]);
  }

  const hours = windowHours(draft.fromHour, draft.toHour);

  return (
    <SettingsScreen
      backLabel="Blocks"
      title={existing ? 'Edit block' : 'New block'}
      subtitle="Your chosen apps are blocked during this window. Calls and messages keep working."
      saveLabel={problem ?? 'Save block'}
      onSave={() => void save()}
    >
      <GlassCard style={styles.card}>
        <Text nativeID="block-name" style={[t.label, { color: c.textSecondary }]}>Name</Text>
        <TextInput
          accessibilityLabelledBy="block-name"
          value={draft.label}
          onChangeText={(label) => set({ label })}
          placeholder="Bedtime, Study, Deep work…"
          placeholderTextColor={c.textMuted}
          maxLength={32}
          style={[t.body, styles.input, { color: c.textPrimary, borderColor: c.glassBorder }]}
        />
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textSecondary }]}>When</Text>
        <HourStepper label="From" value={draft.fromHour} onChange={(fromHour) => set({ fromHour })} />
        <HourStepper label="Until" value={draft.toHour} onChange={(toHour) => set({ toHour })} />
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {draft.fromHour === draft.toHour
            ? 'Pick an end time'
            : `${hours} ${hours === 1 ? 'hour' : 'hours'}${draft.fromHour > draft.toHour ? ', through the night' : ''}`}
        </Text>
        <View accessibilityRole="none" style={styles.days}>
          {DAYS.map((d) => {
            const on = draft.days.includes(d.day);
            return (
              <Pressable
                key={d.day}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={d.name}
                hitSlop={4}
                onPress={() =>
                  set({ days: on ? draft.days.filter((x) => x !== d.day) : [...draft.days, d.day] })
                }
                style={[
                  styles.day,
                  { backgroundColor: on ? c.accent : 'rgba(255,255,255,0.08)' },
                ]}
              >
                <Text style={[t.button, { fontSize: 14, color: on ? c.textOnAccent : c.textSecondary }]}>
                  {d.short}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </GlassCard>

      <GlassCard padded={false} style={styles.list}>
        <Text style={[t.label, styles.listLabel, { color: c.textSecondary }]}>Apps</Text>
        {usage.apps.length === 0 ? (
          <Text style={[t.caption, styles.listLabel, { color: c.textSecondary }]}>
            No apps listed yet. Choose them in Settings → Apps.
          </Text>
        ) : (
          [...usage.apps]
            .sort((a, b) => Number(b.selected) - Number(a.selected))
            .map((app, i) => {
              const on = draft.packages.includes(app.package);
              return (
                <View
                  key={app.package}
                  style={[styles.appRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline }]}
                >
                  <AppIcon packageName={app.package} label={app.label} size={32} />
                  <Text style={[t.bodyMedium, { flex: 1, color: c.textPrimary }]}>{app.label}</Text>
                  <Toggle
                    value={on}
                    label={`Block ${app.label}`}
                    onChange={() =>
                      set({
                        packages: on
                          ? draft.packages.filter((p) => p !== app.package)
                          : [...draft.packages, app.package],
                      })
                    }
                  />
                </View>
              );
            })
        )}
      </GlassCard>

      <GlassCard style={[styles.card, styles.row]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[t.bodyMedium, { color: c.textPrimary }]}>Strict</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            A firm block instead of a choice. One emergency unlock a day always stays.
          </Text>
        </View>
        <Toggle
          value={draft.unbreakable}
          onChange={(unbreakable) => {
            if (unbreakable && !requirePremium('strict')) return;
            set({ unbreakable });
          }}
          label="Strict"
        />
      </GlassCard>

      {existing ? <TextButton label="Delete this block" onPress={remove} /> : null}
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
        accessibilityLabel={`${label} one hour earlier`}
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
        accessibilityLabel={`${label} one hour later`}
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
  listLabel: { paddingVertical: space.sm },
  appRow: { flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: space.md },
});
