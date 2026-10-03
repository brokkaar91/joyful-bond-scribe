import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { AppPicker, Chip, GlassCard, Icon, PrimaryButton, SettingsScreen, TextButton, Tile, Toggle } from '@/components';
import {
  activeDeepPauseSessions,
  insertDeepPauseSession,
  listHardBlockRules,
  saveHardBlockRule,
} from '@/db/repositories';
import { dayKey } from '@/lib/day';
import { isSessionActive, startSession, type DeepPauseSession } from '@/lib/deepPause';
import { formatClock } from '@/lib/format';
import {
  COOLDOWN_STEPS_MIN,
  EARLY_OPEN_MIN,
  EMERGENCY_OPEN_MIN,
  EMERGENCY_PER_WEEK,
  scheduleRuleChange, type HardBlockRule, type HardBlockTrigger } from '@/lib/hardBlock';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { useSettings } from '@/store/settings';
import { usePhoneApps } from '@/store/icons';
import { useUsage } from '@/store/usage';
import { requirePremium } from '@/store/premium';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';

const LENGTHS: { id: string; label: string }[] = [
  { id: '60', get label() { return tr('{n} h', { n: 1 }); } },
  { id: '120', get label() { return tr('{n} h', { n: 2 }); } },
  { id: '240', get label() { return tr('{n} h', { n: 4 }); } },
  { id: 'morning', get label() { return tr('Till morning'); } },
];

const TRIGGERS: { value: HardBlockTrigger; label: string; description: string }[] = [
  {
    value: 'over-budget-1h',
    get label() { return tr('An hour over my limit'); },
    get description() { return tr('Closed for the rest of the day'); },
  },
  {
    value: 'after-23',
    get label() { return tr('After 23:00'); },
    get description() { return tr('Until 07:00'); },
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
  const { c, t } = useTheme();
  const usage = useUsage();
  const settings = useSettings();
  const chosen = usage.apps.filter((a) => a.selected);
  // A strict rule can cover any app on the phone.
  const phoneApps = usePhoneApps(usage.apps);

  const [length, setLength] = useState('120');
  const [session, setSession] = useState<DeepPauseSession | null>(null);
  const [rule, setRule] = useState<HardBlockRule>({
    id: RULE_ID,
    trigger: 'over-budget-1h',
    packages: [],
    firmness: 'until-rule-ends',
    enabled: false,
    effectiveFrom: Date.now(),
  });
  const [pending, setPending] = useState<Date | null>(null);
  const [saved, setSaved] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void activeDeepPauseSessions().then((list) => setSession(list.find((s) => s.unbreakable) ?? null));
      void listHardBlockRules().then((rules) => {
        const found = rules.find((r) => r.id === RULE_ID);
        if (!found) return;
        setRule(found);
        // A loosening saved earlier today still waits for midnight.
        setPending(found.previous?.length && found.effectiveFrom > Date.now() ? new Date(found.effectiveFrom) : null);
      });
    }, []),
  );

  const now = new Date();
  const minutes = length === 'morning' ? minutesUntilMorning(now) : Number(length);
  const until = new Date(now.getTime() + minutes * 60_000);
  const running = session !== null && isSessionActive(session, now);
  const lengthLabel = LENGTHS.find((l) => l.id === length)?.label ?? '';

  async function startStrict() {
    if (!requirePremium('strict')) return;
    const next = startSession({
      label: tr('Strict mode'),
      minutes,
      packages: chosen.map((a) => a.package),
      unbreakable: true,
      now: new Date(),
    });
    await insertDeepPauseSession(next);
    await PauseLoopNative.scheduleDeepPause(next.id, new Date(next.startedAt), new Date(next.endsAt));
    // A strict block is enforced through Deep Pause, so make sure it is on.
    if (!settings.isModuleOn('deep')) await settings.setModule('deep', true);
    await syncNativeWatchLists();
    setSession(next);
  }

  async function saveRules() {
    if (rule.enabled && !requirePremium('strict')) return;
    const next = scheduleRuleChange(rule, { ...rule, firmness: 'until-rule-ends' }, new Date());
    await saveHardBlockRule(next);
    if (rule.enabled && !settings.isModuleOn('hard')) await settings.setModule('hard', true);
    // Detection must watch the apps the rule covers.
    await syncNativeWatchLists();
    setPending(next.effectiveFrom > Date.now() ? new Date(next.effectiveFrom) : null);
    setSaved(true);
  }

  return (
    <SettingsScreen
      backLabel={tr('Today')}
      title={tr('Strict mode')}
      subtitle={tr('For when you really mean it. Once it’s on, you can’t switch it off halfway.')}
      saveLabel={saved ? tr('Rules saved') : tr('Save rules')}
      onSave={() => void saveRules()}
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
          <View accessibilityRole="radiogroup" style={styles.chips}>
            {LENGTHS.map((l) => {
              const on = l.id === length;
              return (
                <Pressable
                  key={l.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => setLength(l.id)}
                  style={[
                    styles.chip,
                    { backgroundColor: on ? c.accent : 'transparent', borderColor: on ? c.accent : 'rgba(255,255,255,0.18)' },
                  ]}
                >
                  <Text style={[t.button, { fontSize: 15, color: on ? c.textOnAccent : c.textPrimary }]}>{l.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[t.display, { fontSize: 34, lineHeight: 38, color: c.textPrimary }]}>{tr('Until {until}', { until: formatClock(until) })}</Text>
          <Text style={[t.caption, { fontSize: 14, color: c.textSecondary }]}>
            {chosen.length > 0 ? chosen.map((a) => a.label).join(', ') : tr('No apps chosen yet.')}
          </Text>
          {chosen.length === 0 ? (
            <PrimaryButton label={tr('Choose apps')} onPress={() => router.push('/settings/apps')} />
          ) : (
            <PrimaryButton
              icon="lock"
              label={tr('Start strict mode · {length}', { length: lengthLabel })}
              onPress={() => void startStrict()}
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
            <Toggle value={rule.enabled} onChange={(v) => { setRule({ ...rule, enabled: v }); setSaved(false); }} label={tr('Automatic strict rule')} />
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
                {tr('You have no daily limit yet, so this rule cannot start.')}
              </Text>
              <TextButton label={tr('Set a daily limit')} onPress={() => router.push('/settings/budget')} />
            </View>
          ) : null}
          <Text style={[t.caption, { fontWeight: '600', color: c.textSecondary }]}>{tr('Which apps')}</Text>
          <AppPicker
            apps={phoneApps}
            selected={new Set(rule.packages)}
            onToggle={(app) => {
              setRule({
                ...rule,
                packages: rule.packages.includes(app.packageName)
                  ? rule.packages.filter((p) => p !== app.packageName)
                  : [...rule.packages, app.packageName],
              });
              setSaved(false);
            }}
            onToggleGroup={(apps, on) => {
              const keys = new Set(apps.map((a) => a.packageName));
              setRule({
                ...rule,
                packages: on ? [...new Set([...rule.packages, ...keys])] : rule.packages.filter((p) => !keys.has(p)),
              });
              setSaved(false);
            }}
            minutes={usage.today.perPackage}
            minutesSuffix={tr('today')}
          />
          <Text style={[t.caption, { fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>
            {tr('Switching a rule off, or making it lighter, takes effect tomorrow — so it can’t be undone in a weak moment. Making it firmer works right away.')}
          </Text>
          {pending ? <Chip label={tr('Your change starts on {pending}', { pending: dayKey(pending) })} tone="warning" /> : null}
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { minHeight: MIN_TOUCH, paddingHorizontal: space.base, borderRadius: MIN_TOUCH / 2, borderWidth: 1.5, justifyContent: 'center' },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
});
