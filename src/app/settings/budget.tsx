import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';

import { AppTimers as AppTimersEditor, SettingsScreen, UsageAccessNotice, useNeedsUsageAccess } from '@/components';
import { listHardBlockRules } from '@/db/repositories';
import { appName } from '@/lib/appName';
import { timersFor, timersTotal, type AppTimers } from '@/lib/appTimers';
import { ruleInForce } from '@/lib/hardBlock';
import { PROEF } from '@/config/trial';
import Limits from '@/proef/rules/Limits';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * App limit (GM1): the same limits as in onboarding, for every chosen app.
 * Together they are the day's total.
 */
export default function TimerSettings() {
  // The trial app (docs/PROEF.md §4) sets the minutes and what happens when they are up on one screen.
  return PROEF ? <Limits /> : <TimersScreen />;
}

function TimersScreen() {
  const needsUsage = useNeedsUsageAccess();
  const { c, t } = useTheme();
  const settings = useSettings();
  const usage = useUsage();

  const apps = useMemo(
    () =>
      usage.apps
        .filter((a) => a.selected && a.category === 'scroll')
        .map((a) => ({ packageName: a.package, label: appName(a.package, a.label) })),
    [usage.apps],
  );
  const baseline = settings.baseline;
  const usual = useMemo(() => baseline?.perAppDailyMinutes ?? {}, [baseline]);
  const sorted = useMemo(() => [...apps].sort((a, b) => (usual[b.packageName] ?? 0) - (usual[a.packageName] ?? 0)), [apps, usual]);
  const [edits, setEdits] = useState<AppTimers>({});
  const timers = timersFor(sorted.map((a) => a.packageName), usual, { ...settings.appTimers, ...edits });
  const total = timersTotal(timers);

  // A strict "an hour over my limit" rule keeps today's lower limit until
  // tomorrow (src/db/repositories.ts getStrictBudget), so say so when raising.
  const [strictRule, setStrictRule] = useState(false);
  useEffect(() => {
    void listHardBlockRules().then((rules) =>
      setStrictRule(rules.some((r) => r.trigger === 'over-budget-1h' && ruleInForce(r, new Date()))),
    );
  }, []);
  const raising = settings.budgetMin > 0 && total > settings.budgetMin;

  async function save() {
    await settings.setAppTimers(timers);
    await usage.saveBudget(total);
    router.back();
  }

  return (
    <SettingsScreen help="timers"
      backLabel={tr('Settings')}
      title={tr('App limit')}
      subtitle={tr('Minutes a day per app, and the time back they add up to. Tap ✕ for an app you don’t want a limit on.')}
      saveLabel={tr('Save')}
      onSave={() => void save()}
      unsaved={Object.keys(edits).length > 0}
    >
      {needsUsage ? <UsageAccessNotice what={tr('your usual time per app')} /> : null}
      {sorted.length > 0 ? (
        <AppTimersEditor apps={sorted} usual={usual} timers={timers} age={settings.age} onChange={setEdits} />
      ) : (
        <Text style={[t.body, { color: c.textSecondary }]}>{tr('Choose the apps that pull you in first, under Your apps.')}</Text>
      )}
      <Text style={[t.caption, styles.note, { color: c.textSecondary }]}>
        {tr('At 80% of an app’s time you get a heads-up. When it’s up, that app gets a longer pause, never a lock.')}
      </Text>
      {strictRule && raising ? (
        <Text style={[t.caption, { color: c.amber }]}>
          {tr('Your strict rule keeps today’s limit until tomorrow, so it can’t be undone in a weak moment.')}
        </Text>
      ) : null}
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: space.sm },
});
