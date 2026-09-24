import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, SelectPill, SettingsScreen, Tile, Toggle } from '@/components';
import { REACHES } from '@/data/goals';
import { composeNudge } from '@/lib/nudges';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';

const FIRST_AFTER = [15, 20, 30];
const PER_DAY = [1, 2, 3];

/** N2 — Nudge settings, with a live preview of the tone. */
export default function NudgeSettings() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const [local, setLocal] = useState(settings.nudges);
  const [reaches, setReaches] = useState(settings.reaches);

  const preview = composeNudge({
    appLabel: 'Instagram',
    sessionMinutes: local.firstAfterMin,
    miniGoal: 'Read 2 pages',
  });

  async function save() {
    await settings.setNudges(local);
    await settings.setReaches(reaches);
    router.back();
  }

  return (
    <SettingsScreen
      backLabel="Settings"
      title="Nudges"
      subtitle="Reminders about what you care about, when you've been scrolling a while."
      saveLabel="Save"
      onSave={() => void save()}
    >
      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>First nudge after</Text>
        <Text style={[t.caption, { color: c.textSecondary }]}>
          Continuous time in your chosen apps
        </Text>
        <View style={styles.pills}>
          {FIRST_AFTER.map((m) => (
            <SelectPill
              key={m}
              label={`${m} min`}
              selected={local.firstAfterMin === m}
              onPress={() => setLocal({ ...local, firstAfterMin: m })}
            />
          ))}
        </View>
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>How often at most</Text>
        <View style={styles.pills}>
          {PER_DAY.map((n) => (
            <SelectPill
              key={n}
              label={`${n} a day`}
              selected={local.maxPerDay === n}
              onPress={() => setLocal({ ...local, maxPerDay: n })}
            />
          ))}
        </View>
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>Remind me of</Text>
        <Text style={[t.caption, { color: c.textSecondary }]}>
          Tap everything that matters to you
        </Text>
        <View style={styles.grid}>
          {REACHES.map((r) => (
            <Tile
              key={r.key}
              label={r.label}
              selected={reaches.includes(r.key)}
              onPress={() =>
                setReaches((prev) =>
                  prev.includes(r.key) ? prev.filter((k) => k !== r.key) : [...prev, r.key],
                )
              }
              compact
              style={styles.tile}
            />
          ))}
        </View>
      </GlassCard>

      <GlassCard style={styles.card}>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={[t.bodyMedium, { color: c.textPrimary }]}>When a session runs long</Text>
            <Text style={[t.caption, { color: c.textMuted }]}>
              After {local.firstAfterMin} unbroken minutes
            </Text>
          </View>
          <Toggle
            value={local.triggers.session}
            onChange={(v) => setLocal({ ...local, triggers: { ...local.triggers, session: v } })}
            label="Nudge on long sessions"
          />
        </View>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={[t.bodyMedium, { color: c.textPrimary }]}>At 80% of your budget</Text>
            <Text style={[t.caption, { color: c.textMuted }]}>One heads-up before it runs out</Text>
          </View>
          <Toggle
            value={local.triggers.budget80}
            onChange={(v) => setLocal({ ...local, triggers: { ...local.triggers, budget80: v } })}
            label="Nudge at 80 per cent of the budget"
          />
        </View>
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>Quiet hours</Text>
        <Text style={[t.body, { color: c.textPrimary }]}>
          {String(local.quietFrom).padStart(2, '0')}:00 – {String(local.quietTo).padStart(2, '0')}:00
        </Text>
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {local.sleepIsGoal
            ? 'You picked sleep as something you want back, so a late nudge is allowed.'
            : 'No nudges at all during these hours.'}
        </Text>
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>Preview</Text>
        <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{preview.title}</Text>
        <Text style={[t.body, { color: c.textSecondary }]}>{preview.body}</Text>
        <Text style={[t.caption, { color: c.textMuted }]}>
          An invitation, never a telling-off. That is the whole tone of this app.
        </Text>
      </GlassCard>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { flexGrow: 1, flexBasis: '45%' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rowText: { flex: 1, gap: 2 },
});
