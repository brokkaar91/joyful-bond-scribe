import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, NotificationsNotice, Segmented, SelectPill, SettingsScreen, TextButton, Toggle } from '@/components';
import { IPHONE } from '@/config/phone';
import { composeNudge } from '@/lib/nudges';
import { formatDuration, formatHours } from '@/lib/format';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

const FIRST_AFTER = [15, 20, 30];
const PER_DAY = [1, 2, 3];

/** N2 — Nudge settings, with a live preview of the tone. */
export default function NudgeSettings() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const [local, setLocal] = useState(settings.nudges);
  const [reaches, setReaches] = useState(settings.reaches);
  // Sleep as something to win back is what lets one nudge into quiet hours.
  const lateOk = reaches.includes('sleep');
  // With the Scroll limit on, a long session gets its pause in the app itself.
  const scrollLimit = settings.isModuleOn('doomscroll');

  // An iPhone tells when most of a limit is used, not how long one visit lasts.
  const preview = IPHONE
    ? {
        title: tr('{used} of your {budget} on {app} today.', { used: formatDuration(24), budget: formatDuration(30), app: 'Instagram' }),
        body: tr('Still what you came for? Fine if it is.'),
      }
    : composeNudge({
        appLabel: 'Instagram',
        sessionMinutes: local.firstAfterMin,
      });

  async function save() {
    await settings.setNudges(local);
    await settings.setReaches(reaches);
    router.back();
  }

  return (
    <SettingsScreen help="nudges"
      backLabel={tr('Settings')}
      title={tr('Nudges')}
      subtitle={tr("A reminder when you've been scrolling a while. Never more than you set here.")}
      saveLabel={tr('Save')}
      onSave={() => void save()}
      unsaved={JSON.stringify(local) !== JSON.stringify(settings.nudges) || lateOk !== settings.reaches.includes('sleep')}
    >
      <NotificationsNotice />
      {scrollLimit ? (
        <GlassCard style={styles.card}>
          <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('Long scrolls: your Scroll limit')}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {tr('It pauses you in the app itself, so you don’t get a notification for that as well.')}
          </Text>
          <TextButton label={tr('Open Scroll limit')} onPress={() => router.push('/settings/doomscroll')} />
        </GlassCard>
      ) : IPHONE ? null : (
      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>{tr('First nudge after')}</Text>
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {tr('Continuous time in your chosen apps')}
        </Text>
        <View style={styles.pills}>
          {FIRST_AFTER.map((m) => (
            <SelectPill
              key={m}
              label={tr('{m} min', { m })}
              selected={local.firstAfterMin === m}
              onPress={() => setLocal({ ...local, firstAfterMin: m })}
            />
          ))}
        </View>
      </GlassCard>
      )}

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>{tr('How often at most')}</Text>
        <Segmented
          options={PER_DAY.map((n) => ({ value: String(n), label: tr('{n} a day', { n }) }))}
          value={String(local.maxPerDay)}
          onChange={(v) => setLocal({ ...local, maxPerDay: Number(v) })}
        />
      </GlassCard>


      <GlassCard style={styles.card}>
        {scrollLimit || IPHONE ? null : (
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('When a session runs long')}</Text>
            <Text style={[t.caption, { color: c.textMuted }]}>
              {tr('After {firstAfterMin} unbroken minutes', { firstAfterMin: local.firstAfterMin })}
            </Text>
          </View>
          <Toggle
            value={local.triggers.session}
            onChange={(v) => setLocal({ ...local, triggers: { ...local.triggers, session: v } })}
            label={tr('Nudge on long sessions')}
          />
        </View>
        )}
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('At 80% of your App limit')}</Text>
            <Text style={[t.caption, { color: c.textMuted }]}>{tr('One heads-up before it runs out')}</Text>
          </View>
          <Toggle
            value={local.triggers.budget80}
            onChange={(v) => setLocal({ ...local, triggers: { ...local.triggers, budget80: v } })}
            label={tr('Nudge at 80 percent of the App limit')}
          />
        </View>
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>{tr('Quiet hours')}</Text>
        <Text style={[t.body, { color: c.textPrimary }]}>
          {formatHours(local.quietFrom, local.quietTo)}
        </Text>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('A late nudge is fine')}</Text>
            <Text style={[t.caption, { color: c.textMuted }]}>
              {lateOk
                ? tr('When sleep is what you want back, one nudge may come in these hours.')
                : tr('No nudges at all during these hours.')}
            </Text>
          </View>
          <Toggle
            value={lateOk}
            onChange={(v) => setReaches((prev) => (v ? [...prev.filter((k) => k !== 'sleep'), 'sleep'] : prev.filter((k) => k !== 'sleep')))}
            label={tr('A late nudge is fine')}
          />
        </View>
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>{tr('Preview')}</Text>
        <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{preview.title}</Text>
        <Text style={[t.body, { color: c.textSecondary }]}>{preview.body}</Text>
        <Text style={[t.caption, { color: c.textMuted }]}>
          {tr('An invitation, never a telling-off. That is the whole tone of this app.')}
        </Text>
      </GlassCard>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rowText: { flex: 1, gap: 2 },
});
