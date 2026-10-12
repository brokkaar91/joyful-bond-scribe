import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { AppIcon, GlassCard, Icon, PrimaryButton, SettingsScreen, Toggle } from '@/components';
import { isNeverPaused, knownLabel } from '@/data/apps';
import { listDeepPauseSchedules, saveDeepPauseSchedule, upsertApp } from '@/db/repositories';
import { appName } from '@/lib/appName';
import { PULL_GROUPS, groupFor } from '@/lib/appGroups';
import type { DeepPauseSchedule } from '@/lib/deepPause';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { useAppIcons } from '@/store/icons';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/** The evening block the toolkit offers: every night 22:00–07:00, like the Bedtime template. */
const EVENING_ID = 'detox-evening';

/**
 * DT2 — Your toolkit: the proven helpers ScreenLimit already has, offered
 * when a detox starts. The pause before the three apps that take most, and an
 * evening block. Each with one line on why it works; nothing is required, and
 * "Open anyway" always works.
 */
export default function DetoxToolkit() {
  const { c, t } = useTheme();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const usage = useUsage();
  const settings = useSettings();
  const labels = useAppIcons((s) => s.labels);
  const [schedules, setSchedules] = useState<DeepPauseSchedule[]>([]);
  const [pauseOn, setPauseOn] = useState(true);
  const [eveningOn, setEveningOn] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void listDeepPauseSchedules().then(setSchedules);
  }, []);

  // The three apps that pull hardest, from the week before ScreenLimit.
  const heaviest = useMemo(() => {
    const perApp = settings.baseline?.perAppDailyMinutes ?? {};
    return Object.entries(perApp)
      .filter(([pkg]) => !isNeverPaused(pkg) && PULL_GROUPS.includes(groupFor(pkg)))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([pkg]) => pkg);
  }, [settings.baseline]);
  const nameOf = (pkg: string) => appName(pkg, usage.apps.find((a) => a.package === pkg)?.label, labels[pkg], knownLabel(pkg));
  const eveningExists = schedules.some((s) => s.enabled && s.fromHour >= 20 && s.id !== EVENING_ID);

  async function done() {
    setBusy(true);
    if (pauseOn) {
      for (const pkg of heaviest) await upsertApp({ package: pkg, label: nameOf(pkg), category: 'scroll', selected: true });
      if (!settings.isModuleOn('scroll')) await settings.setModule('scroll', true);
    }
    if (eveningOn && !eveningExists) {
      const chosen = usage.apps.filter((a) => a.selected).map((a) => a.package);
      await saveDeepPauseSchedule({
        id: EVENING_ID,
        label: tr('Bedtime'),
        days: [0, 1, 2, 3, 4, 5, 6],
        fromHour: 22,
        toHour: 7,
        packages: [...new Set([...chosen, ...(pauseOn ? heaviest : [])])],
        unbreakable: false,
        enabled: true,
      });
      if (!settings.isModuleOn('deep')) await settings.setModule('deep', true);
    }
    await usage.refresh();
    await syncNativeWatchLists();
    setBusy(false);
    router.replace(next === 'invite' ? '/detox/invite' : '/detox');
  }

  return (
    <SettingsScreen backLabel={tr('Back')} title={tr('Your toolkit')} subtitle={tr('Nothing is required. These make it easier.')}>
      {heaviest.length > 0 ? (
        <GlassCard style={styles.card}>
          <View style={styles.row}>
            <Icon name="shield" size={22} color={c.accent} />
            <Text style={[t.heading, { flex: 1, color: c.textPrimary }]}>{tr('A pause before your heaviest apps')}</Text>
            <Toggle value={pauseOn} onChange={setPauseOn} label={tr('A pause before your heaviest apps')} />
          </View>
          <View style={styles.apps}>
            {heaviest.map((pkg) => (
              <View key={pkg} style={styles.app}>
                <AppIcon packageName={pkg} label={nameOf(pkg)} size={32} />
                <Text numberOfLines={1} style={[t.caption, { color: c.textSecondary }]}>{nameOf(pkg)}</Text>
              </View>
            ))}
          </View>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {tr('A few seconds before the app opens is often enough to choose differently.')}
          </Text>
        </GlassCard>
      ) : null}

      <GlassCard style={styles.card}>
        <View style={styles.row}>
          <Icon name="moon" size={22} color={c.accent} />
          <View style={{ flex: 1 }}>
            <Text style={[t.heading, { color: c.textPrimary }]}>{tr('An evening block')}</Text>
            <Text style={[t.caption, { color: c.textMuted }]}>{eveningExists ? tr('You already have a block at night.') : tr('Every night 22:00 – 07:00')}</Text>
          </View>
          {eveningExists ? <Icon name="check" size={20} color={c.accent} /> : <Toggle value={eveningOn} onChange={setEveningOn} label={tr('An evening block')} />}
        </View>
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {tr('Most extra screen time happens late at night. A block takes the choice away.')}
        </Text>
      </GlassCard>

      <Text style={[t.caption, { color: c.textMuted }]}>{tr('“Open anyway” always works. You can change all of this in Blocks and Settings.')}</Text>
      <PrimaryButton label={busy ? tr('One moment…') : tr('Continue')} disabled={busy} onPress={() => void done()} />
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  apps: { flexDirection: 'row', gap: space.md },
  app: { flex: 1, alignItems: 'center', gap: 4 },
});
