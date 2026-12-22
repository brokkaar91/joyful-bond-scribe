import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Redirect, router, useFocusEffect } from 'expo-router';

import {
  RankedAppList,
  Chip,
  DurationSlider,
  GlassCard,
  Icon,
  PrimaryButton,
  SettingsScreen,
  TextButton,
  Tile,
  Toggle,
} from '@/components';
import {
  activeDeepPauseSessions,
  insertDeepPauseSession,
  listHardBlockRules,
  saveHardBlockRule,
} from '@/db/repositories';
import { isSessionActive, startSession, type DeepPauseSession } from '@/lib/deepPause';
import { formatClock, formatHour } from '@/lib/format';
import { STRICT_STOPS, durationLabel } from '@/lib/slider';
import {
  COOLDOWN_STEPS_MIN,
  EARLY_OPEN_MIN,
  EMERGENCY_OPEN_MIN,
  EMERGENCY_PER_WEEK,
  scheduleRuleChange, type HardBlockRule, type HardBlockTrigger } from '@/lib/hardBlock';
import { PROEF } from '@/config/trial';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { usePause } from '@/store/pause';
import { useSettings } from '@/store/settings';
import { usePhoneApps } from '@/store/icons';
import { useRankedApps } from '@/store/rankedApps';
import { useUsage } from '@/store/usage';
import { requirePremium } from '@/store/premium';
import { space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';


const TRIGGERS: { value: HardBlockTrigger; label: string; description: string }[] = [
  {
    value: 'over-budget-1h',
    get label() { return tr('An hour over my limit'); },
    get description() { return tr('Closed for the rest of the day'); },
  },
  {
    value: 'after-23',
    get label() { return tr('After {time}', { time: formatHour(23) }); },
    get description() { return tr('Until {time}', { time: formatHour(7) }); },
  },
  {
    value: 'always',
    get label() { return tr('Always'); },
    get description() { return tr('These apps stay closed'); },
  },
];

const RULE_ID = 'primary';

/** Minutes from now until the next 07:00. */
function minutesUntilMorning(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 7, 0, 0, 0);
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  return Math.round((next.getTime() - now.getTime()) / 60_000);
}

/**
 * A4 — Strict mode (v2). Start a strict block now — it cannot be ended early,
 * an app opens only after a wait (S2, the cooldown) — and, below, the automatic
 * rules. Loosening a rule only takes effect tomorrow. We never use Device
 * Admin and never stop anyone uninstalling (CLAUDE.md rules 4 and 5).
 */
export default function StrictMode() {
  // The trial app (docs/PROEF.md §4) has no Strict mode screen: strict is a switch on Focus and on a block.
  return PROEF ? <Redirect href="/blocks" /> : <StrictScreen />;
}

function StrictScreen() {
  const { c, t } = useTheme();
  const usage = useUsage();
  const settings = useSettings();
  const chosen = usage.apps.filter((a) => a.selected);
  // A strict rule can cover any app on the phone.
  const phoneApps = usePhoneApps(usage.apps);
  const ranked = useRankedApps(phoneApps);

  const [length, setLength] = useState(120);
  const [tillMorning, setTillMorning] = useState(false);
  const [session, setSession] = useState<DeepPauseSession | null>(null);
  const [rule, setRule] = useState<HardBlockRule>({
    id: RULE_ID,
    trigger: 'over-budget-1h',
    packages: [],
    firmness: 'until-rule-ends',
    enabled: false,
    effectiveFrom: Date.now(),
  });
  /** Something was loosened today; the stricter version holds until midnight. */
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  /** The rule as it is stored, to know whether something still has to be saved. */
  const [stored, setStored] = useState<HardBlockRule | null>(null);

  useFocusEffect(
    useCallback(() => {
      void activeDeepPauseSessions().then((list) => setSession(list.find((s) => s.unbreakable) ?? null));
      void listHardBlockRules().then((rules) => {
        const found = rules.find((r) => r.id === RULE_ID);
        if (!found) return;
        setRule(found);
        setStored(found);
        // A loosening saved earlier today still waits for midnight.
        setPending(!!found.previous?.length && found.effectiveFrom > Date.now());
      });
    }, []),
  );

  const now = new Date();
  const minutes = tillMorning ? minutesUntilMorning(now) : length;
  const until = new Date(now.getTime() + minutes * 60_000);
  const running = session !== null && isSessionActive(session, now);
  const lengthLabel = durationLabel(minutes);
  const same = (a: HardBlockRule, b: HardBlockRule) =>
    a.enabled === b.enabled && a.trigger === b.trigger && [...a.packages].sort().join() === [...b.packages].sort().join();
  const changed = stored ? !same(rule, stored) : rule.enabled;

  // There is no way to stop it halfway, so it asks once more.
  function askStrict() {
    if (!requirePremium('strict')) return;
    Alert.alert(
      tr('Start Strict mode?'),
      trCount(
        chosen.length,
        '{n} app stays closed until {time}. You can’t stop it halfway.',
        '{n} apps stay closed until {time}. You can’t stop it halfway.',
        { time: formatClock(new Date(Date.now() + minutes * 60_000)) },
      ),
      [
        { text: tr('Not now'), style: 'cancel' },
        { text: tr('Start'), onPress: () => void startStrict() },
      ],
    );
  }

  async function startStrict() {
    const next = startSession({
      label: tr('Strict mode'),
      minutes,
      packages: chosen.map((a) => a.package),
      unbreakable: true,
      now: new Date(),
    });
    await insertDeepPauseSession(next);
    // A Focus covers its apps at once, also one let in by "Open anyway" a moment ago.
    await usePause.getState().endGrace(next.packages);
    await PauseLoopNative.scheduleDeepPause(next.id, new Date(next.startedAt), new Date(next.endsAt));
    // A strict block is enforced through Deep Pause, so make sure it is on.
    if (!settings.isModuleOn('deep')) await settings.setModule('deep', true);
    await syncNativeWatchLists();
    setSession(next);
  }

  /** False when it was not saved: the paywall came up instead. */
  async function saveRules(): Promise<boolean> {
    if (rule.enabled && !requirePremium('strict')) return false;
    // Compared with the rule as it is stored, not with what is on screen: that
    // is how a loosened rule keeps holding until midnight.
    const before = (await listHardBlockRules()).find((r) => r.id === RULE_ID) ?? { ...rule, enabled: false, effectiveFrom: 0, previous: [] };
    const next = scheduleRuleChange(before, { ...rule, firmness: 'until-rule-ends' }, new Date());
    await saveHardBlockRule(next);
    if (rule.enabled && !settings.isModuleOn('hard')) await settings.setModule('hard', true);
    // Detection must watch the apps the rule covers.
    await syncNativeWatchLists();
    setRule(next);
    setStored(next);
    setPending(next.effectiveFrom > Date.now());
    setSaved(true);
    return true;
  }

  /** Switched on for the first time: start with the apps already chosen. */
  function toggleRule(enabled: boolean) {
    setRule({ ...rule, enabled, packages: enabled && rule.packages.length === 0 ? chosen.map((a) => a.package) : rule.packages });
    setSaved(false);
  }

  return (
    <SettingsScreen help="strict"
      backLabel={tr('Today')}
      title={tr('Strict mode')}
      subtitle={tr('For when you really mean it. Once it’s on, you can’t switch it off halfway.')}
      saveLabel={saved ? tr('Rules saved') : tr('Save rules')}
      onSave={() => void saveRules()}
      unsaved={changed}
      saveAndLeave={() => void saveRules().then((ok) => (ok ? router.back() : undefined))}
    >
      {running ? (
        <GlassCard style={[styles.card, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]}>
          <View style={styles.row}>
            <Icon name="lock" size={22} color={c.accent} strokeWidth={2.1} />
            <Text style={[t.label, { color: c.accent }]}>{tr('Strict mode is on')}</Text>
          </View>
          <Text style={[t.display, { fontSize: 34, lineHeight: 38, color: c.textPrimary }]}>
            {tr('Until {time}', { time: formatClock(new Date(session.endsAt)) })}
          </Text>
          <Text style={[t.caption, { fontSize: 14, color: c.textSecondary }]}>
            {trCount(
              session.packages.length,
              '{n} app blocked. It ends on its own; there is no stop button.',
              '{n} apps blocked. It ends on its own; there is no stop button.',
            )}
          </Text>
        </GlassCard>
      ) : (
        <GlassCard style={styles.card}>
          <Text style={[t.caption, { fontSize: 14, fontWeight: '600', color: c.textSecondary }]}>{tr('How long')}</Text>
          <DurationSlider
            label={tr('How long')}
            value={minutes}
            valueLabel={tillMorning ? lengthLabel : undefined}
            stops={STRICT_STOPS}
            ticks={[15, 180, 360, 720]}
            onChange={(m) => {
              setTillMorning(false);
              setLength(m);
            }}
          />
          <TextButton
            label={`${tr('Till morning · {time}', { time: formatHour(7) })}${tillMorning ? ' ✓' : ''}`}
            onPress={() => setTillMorning(true)}
            style={{ alignSelf: 'center' }}
          />
          <Text style={[t.display, { fontSize: 34, lineHeight: 38, color: c.textPrimary }]}>{tr('Until {until}', { until: formatClock(until) })}</Text>
          <Text style={[t.caption, { fontSize: 14, color: c.textSecondary }]}>
            {chosen.length > 0 ? chosen.map((a) => a.label).join(', ') : tr('No apps chosen yet.')}
          </Text>
          {chosen.length === 0 ? (
            <PrimaryButton label={tr('Choose apps')} onPress={() => router.push('/settings/apps')} />
          ) : (
            <PrimaryButton
              icon="lock"
              label={tr('Start Strict mode · {length}', { length: lengthLabel })}
              onPress={askStrict}
            />
          )}
        </GlassCard>
      )}

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textSecondary }]}>{tr('While it’s on')}</Text>
        <Point icon="lock" text={tr('The blocked apps stay closed instead of offering a choice')} />
        <Point icon="lock" text={tr('It can’t be ended early, not even from Today')} />
        <Text style={[t.label, { color: c.textSecondary, marginTop: space.sm }]}>{tr('Always')}</Text>
        <Point icon="shield" color={c.accent} text={tr('Still need an app? Wait {wait} minutes, then it opens for {open}. An urge usually passes while you wait.', { wait: COOLDOWN_STEPS_MIN[0], open: EARLY_OPEN_MIN })} />
        <Point icon="alert" color={c.accent} text={tr('A real emergency? Open the app right away for {open} minutes, {max} times a week.', { open: EMERGENCY_OPEN_MIN, max: EMERGENCY_PER_WEEK })} />
        <Point icon="check" color={c.accent} text={tr('Uninstalling is never blocked — your phone stays yours')} />
      </GlassCard>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={[t.label, { color: c.textSecondary }]}>{tr('Automatic rules')}</Text>
        <GlassCard style={styles.card}>
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Strict on its own')}</Text>
              <Text style={[t.caption, { color: c.textSecondary }]}>{tr('A firm block that starts by itself.')}</Text>
            </View>
            <Toggle value={rule.enabled} onChange={toggleRule} label={tr('Automatic strict rule')} />
          </View>
          {TRIGGERS.map((trigger) => (
            <Tile
              key={trigger.value}
              label={trigger.label}
              sublabel={trigger.description}
              selected={rule.trigger === trigger.value}
              onPress={() => { setRule({ ...rule, trigger: trigger.value }); setSaved(false); }}
            />
          ))}
          {rule.trigger === 'over-budget-1h' && usage.budgetMin <= 0 ? (
            <View style={{ gap: space.xs }}>
              <Text style={[t.caption, { fontSize: 14, lineHeight: 20, color: c.amber }]}>
                {tr('You have no App limit yet, so this rule cannot start.')}
              </Text>
              <TextButton label={tr('Set an App limit')} onPress={() => router.push('/settings/budget')} />
            </View>
          ) : null}
          <Text style={[t.caption, { fontWeight: '600', color: c.textSecondary }]}>{tr('Which apps')}</Text>
          {rule.enabled && rule.packages.length === 0 ? (
            <Text style={[t.caption, { fontSize: 14, lineHeight: 20, color: c.amber }]}>{tr('Pick at least one app, or this rule has nothing to close.')}</Text>
          ) : null}
          <RankedAppList
            apps={ranked}
            selected={new Set(rule.packages)}
            onToggle={(pkg) => {
              setRule({
                ...rule,
                packages: rule.packages.includes(pkg) ? rule.packages.filter((p) => p !== pkg) : [...rule.packages, pkg],
              });
              setSaved(false);
            }}
          />
          <Text style={[t.caption, { fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>
            {tr('Switching a rule off, or making it lighter, takes effect tomorrow — so it can’t be undone in a weak moment. Making it firmer works right away.')}
          </Text>
          {pending ? <Chip label={tr('Your change starts tomorrow')} tone="warning" /> : null}
        </GlassCard>
      </View>
    </SettingsScreen>
  );

  function Point({ icon, text, color }: { icon: 'lock' | 'shield' | 'check' | 'alert'; text: string; color?: string }) {
    return (
      <View style={styles.point}>
        <Icon name={icon} size={20} color={color ?? c.textPrimary} />
        <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textPrimary }]}>{text}</Text>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  card: { gap: space.md, borderRadius: 24 },
  section: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
});
