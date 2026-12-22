import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, Icon, LogoLockup, PrimaryButton } from '@/components';
import { categoryFor, isNeverPaused, SCROLL_PACKAGES } from '@/data/apps';
import { listDeepPauseSchedules, saveDeepPauseSchedule, upsertApp } from '@/db/repositories';
import { language, tr } from '@/i18n';
import { LANGUAGES, languageName } from '@/i18n/detect';
import { groupFor } from '@/lib/appGroups';
import { appName } from '@/lib/appName';
import { preselect, splitTop, type RankedApp } from '@/lib/appRanking';
import { formatHour, formatHours, formatMinutes } from '@/lib/format';
import { EVENING_BLOCK_ID } from '@/lib/onboardingSteps';
import { FREE_LIMITS } from '@/lib/premium';
import { stepHour, togetherStops } from '@/lib/simple';
import { durationLabel, nearestIndex } from '@/lib/slider';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { setTimeTogether } from '@/proef/actions';
import { momentLabel } from '@/proef/simple/FocusSheet';
import SwitchOn from '@/proef/permissions/SwitchOn';
import SwitchPicture from '@/proef/permissions/SwitchPicture';
import Glow from '@/proef/ui/Glow';
import Page, { Private } from '@/proef/ui/Page';
import { Group, Quiet, Row, SwitchRow, TimeRow } from '@/proef/ui/Rows';
import StopSlider from '@/proef/ui/StopSlider';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { refuseLockedSchedule } from '@/services/strictGuard';
import { registerNudgeActions, scheduleWeeklyReport } from '@/services/notifications';
import { usePhoneApps } from '@/store/icons';
import { useMeasured, useOnboarding } from '@/store/onboarding';
import { usePermissions } from '@/store/permissions';
import { requirePremium, usePremium } from '@/store/premium';
import { useRankedApps } from '@/store/rankedApps';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';

type Step = 'welcome' | 'access' | 'apps' | 'time' | 'rest' | 'shield';
const ORDER: Step[] = ['welcome', 'access', 'apps', 'time', 'rest', 'shield'];
const SHOWN_APPS = 6;

/**
 * The first minute of version Eenvoudig (docs/PROEF.md §3): three questions,
 * and the permissions they need. No age, no years, no account, no paywall.
 */
export default function Start() {
  const perms = usePermissions();
  const entitled = usePremium((s) => s.entitled);
  const measured = useMeasured();
  const usage = useUsage();
  const [step, setStep] = useState<Step>('welcome');
  /** Back inside the last step, which has pages of its own. */
  const inner = useRef<(() => boolean) | null>(null);

  const phoneApps = usePhoneApps();
  const ranked = useRankedApps(phoneApps);
  const list = useMemo<RankedApp[]>(() => {
    const perApp = measured?.perApp ?? {};
    const mine = ranked.filter((a) => categoryFor(a.packageName) !== 'ai' && !isNeverPaused(a.packageName));
    // Nothing installed could be read: the apps we know, so the question is never empty.
    const base = mine.length > 0 ? mine : Object.entries(SCROLL_PACKAGES).slice(0, 6).map(([packageName, label]) => ({ packageName, label, dailyMinutes: 0, pulls: true, known: true }));
    return base.map((a) => ({ ...a, label: appName(a.packageName, a.label), dailyMinutes: perApp[a.packageName] ?? 0 }));
  }, [ranked, measured]);

  // A browser is in the list, but never switched on for you: you need it for too much.
  // Played again: what is chosen now, not the suggestion once more.
  const before = useMemo(() => usage.apps.filter((a) => a.selected && a.category === 'scroll').map((a) => a.package), [usage.apps]);
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const chosen = useMemo(
    () => picked ?? (before.length > 0 ? new Set(before) : preselect(list.filter((a) => groupFor(a.packageName) !== 'browsers'), entitled ? 4 : FREE_LIMITS.scrollApps)),
    [picked, before, list, entitled],
  );

  const usual = useMemo(() => measured?.perApp ?? {}, [measured]);
  const now = [...chosen].reduce((sum, p) => sum + (usual[p] ?? 0), 0);
  const stops = togetherStops(chosen.size, now);
  const [wanted, setWanted] = useState<number | null>(null);
  const total = stops[nearestIndex(stops, wanted ?? (now > 0 ? now * 0.7 : chosen.size * 30))]!;
  const [hours, setHours] = useState({ from: 22.5, to: 7 });

  const go = (d: 1 | -1) =>
    setStep((s) => {
      let i = ORDER.indexOf(s) + d;
      // Usage access that is already there is not asked again.
      if (ORDER[i] === 'access' && usePermissions.getState().usageStats) i += d;
      // Without apps there is no time to give and nothing to rest from.
      if (chosen.size === 0 && (ORDER[i] === 'time' || ORDER[i] === 'rest')) i = ORDER.indexOf(d > 0 ? 'shield' : 'apps');
      return ORDER[Math.max(0, i)]!;
    });

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 'welcome') return false;
      if (step === 'shield' && inner.current?.()) return true;
      go(-1);
      return true;
    });
    return () => sub.remove();
  });

  // Back from Android's page with access on: straight to the apps.
  useEffect(() => {
    if (step !== 'access' || !perms.usageStats) return;
    void useOnboarding.getState().measure().then(() => setStep('apps'));
  }, [step, perms.usageStats]);

  async function saveApps() {
    const known = new Set(usage.apps.map((a) => a.package));
    for (const a of list.filter((x) => chosen.has(x.packageName) || known.has(x.packageName))) {
      await upsertApp({ package: a.packageName, label: a.label, category: 'scroll', selected: chosen.has(a.packageName) });
    }
    await usage.refresh();
    setPicked(new Set(chosen));
    go(1);
  }

  async function saveRest(on: boolean) {
    const old = (await listDeepPauseSchedules()).find((s) => s.id === EVENING_BLOCK_ID);
    // A strict one that runs now stays as it is.
    if (old && refuseLockedSchedule(old)) return go(1);
    if (on || old) {
      await saveDeepPauseSchedule({
        id: EVENING_BLOCK_ID,
        label: momentLabel(hours.from, hours.to),
        days: [0, 1, 2, 3, 4, 5, 6],
        fromHour: hours.from,
        toHour: hours.to,
        packages: [...chosen],
        unbreakable: old?.unbreakable ?? false,
        enabled: on,
      });
    }
    go(1);
  }

  async function finish() {
    await useSettings.getState().completeOnboarding();
    // Without notifications these can fail; the first minute still ends.
    await registerNudgeActions().catch(() => undefined);
    await scheduleWeeklyReport().catch(() => undefined);
    await syncNativeWatchLists().catch(() => undefined);
    router.replace('/today?hello=1');
  }

  function toggle(pkg: string) {
    const next = new Set(chosen);
    if (next.has(pkg)) next.delete(pkg);
    else {
      if (!entitled && next.size >= FREE_LIMITS.scrollApps && !requirePremium('apps')) return;
      next.add(pkg);
    }
    setPicked(next);
  }

  switch (step) {
    case 'welcome':
      return <Welcome onNext={() => go(1)} />;
    case 'access':
      return (
        <Page
          title={tr('Which apps take your time?')}
          text={tr('Your phone already keeps track. Let ScreenLimit look, and you see your biggest apps at once.')}
          button={tr('Allow usage access')}
          onNext={() => void PauseLoopNative.openUsageAccessSettings()}
          quiet={tr('Continue without')}
          onQuiet={() => go(1)}
          onBack={() => go(-1)}
        >
          <SwitchPicture kind="usage" />
          <Private text={tr('It stays on this phone. No ads, no trackers.')} />
        </Page>
      );
    case 'apps':
      return (
        <AppsPage list={list} chosen={chosen} suggested={picked === null && before.length === 0} onToggle={toggle} onNext={() => void saveApps()} onBack={() => go(-1)} />
      );
    case 'time':
      return (
        <Page
          dot={1}
          title={tr('How much time do they get together?')}
          {...(now > 0 ? { text: tr('Now it is {time} a day.', { time: durationLabel(now) }) } : {})}
          button={tr('Continue')}
          onNext={() => void setTimeTogether(total, usual).then(() => go(1))}
          onBack={() => go(-1)}
        >
          <Big
            value={durationLabel(total)}
            text={now - total >= 5 ? tr('That gives you {time} a day back.', { time: durationLabel(now - total) }) : tr('a day, for all your apps together')}
          />
          <StopSlider
            count={stops.length}
            index={nearestIndex(stops, total)}
            label={tr('Time a day for your apps together')}
            valueText={durationLabel(total)}
            onMove={(i) => setWanted(stops[i]!)}
            onDone={(i) => setWanted(stops[i]!)}
          />
        </Page>
      );
    case 'rest':
      return (
        <Page
          dot={2}
          title={tr('When do you want some rest?')}
          text={tr('Then your apps close by themselves.')}
          button={tr('Continue')}
          onNext={() => void saveRest(true)}
          quiet={tr('Not now')}
          onQuiet={() => void saveRest(false)}
          onBack={() => go(-1)}
        >
          <Big value={formatHours(hours.from, hours.to)} />
          <Group>
            <TimeRow title={tr('Closed from')} value={formatHour(hours.from)} earlier={tr('Earlier')} later={tr('Later')} onStep={(d) => setHours((h) => ({ ...h, from: stepHour(h.from, d, h.to) }))} />
            <TimeRow title={tr('Open again at')} value={formatHour(hours.to)} earlier={tr('Earlier')} later={tr('Later')} onStep={(d) => setHours((h) => ({ ...h, to: stepHour(h.to, d, h.from) }))} />
          </Group>
        </Page>
      );
    case 'shield':
      return <SwitchOn back={inner} onBack={() => go(-1)} next={() => void finish()} />;
  }
}

function Welcome({ onNext }: { onNext: () => void }) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const setLanguage = useSettings((s) => s.setLanguage);
  return (
    <Glow>
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.base }]}>
        <View style={styles.center}>
          <LogoLockup height={64} fontSize={34} />
          <Text accessibilityRole="header" style={[t.display, { textAlign: 'center', color: c.textPrimary }]}>{tr('Take back your life.')}</Text>
          <Text style={[t.body, { textAlign: 'center', color: c.textSecondary }]}>{tr('Three short questions, and the rest goes by itself.')}</Text>
        </View>
        <PrimaryButton label={tr('Start')} onPress={onNext} />
        {/* The trial is in Dutch and English; the other languages have no texts for it. */}
        <View style={styles.languages}>
          {LANGUAGES.filter((l) => (l === 'nl' || l === 'en') && l !== language()).map((l) => (
            <Quiet key={l} label={languageName(l)} onPress={() => void setLanguage(l)} />
          ))}
        </View>
        <Private text={tr('Your screen time stays on your phone.')} />
      </ScrollView>
    </Glow>
  );
}

function AppsPage({ list, chosen, suggested, onToggle, onNext, onBack }: { list: RankedApp[]; chosen: Set<string>; suggested: boolean; onToggle: (pkg: string) => void; onNext: () => void; onBack: () => void }) {
  const { c } = useTheme();
  const [all, setAll] = useState(false);
  const { top, rest } = splitTop(list, chosen, SHOWN_APPS);
  const shown = all ? [...top, ...rest] : top.length > 0 ? top : rest.slice(0, SHOWN_APPS);
  return (
    <Page
      dot={0}
      title={tr('Which apps take your time?')}
      text={suggested && chosen.size > 0 ? tr('Your {n} biggest are already on.', { n: chosen.size }) : tr('Switch on what you want less of.')}
      button={tr('Continue')}
      onNext={onNext}
      onBack={onBack}
    >
      <Group>
        {shown.map((a) => (
          <SwitchRow
            key={a.packageName}
            title={a.label}
            {...(a.dailyMinutes >= 1 ? { detail: tr('{time} a day', { time: formatMinutes(a.dailyMinutes) }) } : {})}
            leading={<AppIcon packageName={a.packageName} label={a.label} size={37} />}
            value={chosen.has(a.packageName)}
            onChange={() => onToggle(a.packageName)}
          />
        ))}
        {!all && rest.length > 0 ? <Row title={tr('Other apps')} titleColor={c.link} trailing={<Icon name="chevDown" size={18} color={c.link} />} onPress={() => setAll(true)} /> : null}
      </Group>
    </Page>
  );
}

function Big({ value, text }: { value: string; text?: string }) {
  const { c, t } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <Text adjustsFontSizeToFit numberOfLines={1} style={[t.display, { fontSize: 44, lineHeight: 52, color: c.textPrimary }]}>{value}</Text>
      {text ? <Text style={[t.body, { textAlign: 'center', color: c.textSecondary }]}>{text}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: space.lg, gap: space.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.base, minHeight: 300 },
  languages: { alignItems: 'center' },
});
