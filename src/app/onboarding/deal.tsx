import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { AppIcon, OnboardingStep } from '@/components';
import DealEditor from '@/deal/DealEditor';
import { tr, trCount } from '@/i18n';
import { suggestDeal, type Deal } from '@/lib/deal';
import { appName } from '@/lib/appName';
import { AFTER_DEAL, STEP } from '@/lib/onboardingSteps';
import { averageOpens } from '@/lib/usage';
import * as systemUsage from '@/services/usage';
import { useDeal } from '@/store/deal';
import { useInstead } from '@/store/instead';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';

/** So many icons fit next to each other. */
const MAX_ICONS = 7;

/**
 * The one question of the setup (docs/AFSPRAAK.md): a sentence that is filled
 * in already, at about half of what they do now. It holds for every app they
 * chose; later each app can get its own.
 */
export default function DealStep() {
  const { c, t } = useTheme();
  const rows = useUsage((s) => s.apps);
  const baseline = useSettings((s) => s.baseline);
  const usual = useMemo(() => baseline?.perAppDailyMinutes ?? {}, [baseline]);
  const apps = useMemo(
    () =>
      rows
        .filter((a) => a.selected && a.category !== 'ai')
        .map((a) => ({ pkg: a.package, label: appName(a.package, a.label) }))
        .sort((a, b) => (usual[b.pkg] ?? 0) - (usual[a.pkg] ?? 0)),
    [rows, usual],
  );
  const total = apps.reduce((sum, a) => sum + (usual[a.pkg] ?? 0), 0);
  const measured = (baseline?.daysMeasured ?? 0) > 0;
  // Back on this step: the sentence they made, not our suggestion again.
  const base = useDeal((s) => s.base);
  const [edited, setEdited] = useState<Deal | null>(null);
  const deal = edited ?? base ?? suggestDeal(measured && apps.length > 0 ? total / apps.length : null);
  const [opens, setOpens] = useState<number | null>(null);
  const [picks, setPicks] = useState(0);
  const [instead, setInstead] = useState<string[]>(() => useInstead.getState().chosen);
  const only = apps.length === 1 ? apps[0]! : null;
  useEffect(() => {
    if (only) void systemUsage.completeDays(7).then((days) => setOpens(averageOpens(days, only.pkg))).catch(() => undefined);
  }, [only]);

  async function save() {
    await Promise.all([useDeal.getState().begin(apps.map((a) => a.pkg), deal), useInstead.getState().choose(instead)]);
    router.push(AFTER_DEAL);
  }

  return (
    <OnboardingStep
      step={STEP.deal}
      toEnd={picks}
      title={tr('Make one agreement with yourself')}
      subtitle={apps.length === 0 ? tr('No apps chosen, so there is nothing to agree on yet. You can do this any time on Today.') : tr('Tap a word to change it.')}
      ctaLabel={apps.length === 0 ? tr('Continue') : tr('That’s the deal')}
      onContinue={() => void (apps.length === 0 ? router.push(AFTER_DEAL) : save())}
      footnote={apps.length > 1 ? tr('Later you can give each app a sentence of its own.') : undefined}
    >
      {apps.length > 0 ? (
        <>
          {apps.length > 1 ? (
            <View style={styles.apps} accessible accessibilityLabel={apps.map((a) => a.label).join(', ')}>
              {apps.slice(0, MAX_ICONS).map((a) => (
                <AppIcon key={a.pkg} packageName={a.pkg} label={a.label} size={34} />
              ))}
              {apps.length > MAX_ICONS ? <Text style={[t.bodyMedium, { fontSize: 15, color: c.textSecondary }]}>{trCount(apps.length - MAX_ICONS, '+{n}', '+{n}')}</Text> : null}
            </View>
          ) : null}
          <DealEditor app={only ? only.label : tr('each app')} deal={deal} onChange={setEdited} usual={measured ? total : null} opens={only ? opens : null} count={apps.length} instead={instead} onInstead={setInstead} onPick={() => setPicks((n) => n + 1)} />
        </>
      ) : null}
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({ apps: { flexDirection: 'row', alignItems: 'center', gap: space.sm } });
