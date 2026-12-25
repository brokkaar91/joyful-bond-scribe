import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import {
  RankedAppList,
  Chip,
  GlassCard,
  Icon,
  SettingsScreen,
  TextButton,
  Tile,
  Toggle,
} from '@/components';
import {
  listHardBlockRules,
  saveHardBlockRule,
} from '@/db/repositories';
import { appName } from '@/lib/appName';
import { formatHour } from '@/lib/format';
import { activeApps } from '@/lib/premium';
import {
  COOLDOWN_STEPS_MIN,
  EARLY_OPEN_MIN,
  EMERGENCY_OPEN_MIN,
  scheduleRuleChange, type HardBlockRule, type HardBlockTrigger } from '@/lib/hardBlock';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { useSettings } from '@/store/settings';
import { usePhoneApps } from '@/store/icons';
import { useRankedApps } from '@/store/rankedApps';
import { useUsage } from '@/store/usage';
import { usePremium } from '@/store/premium';
import { space, useTheme } from '@/theme';
import { onlySeparate } from '@/deal/onlySeparate';
import { tr } from '@/i18n';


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

/**
 * Locked by itself (docs/EENVOUDIG.md): only the automatic rules. A lock for now is the switch on Focus, and
 * for a set time the switch on that block. Loosening a rule takes effect tomorrow. We never use Device Admin
 * and never stop anyone uninstalling (CLAUDE.md rules 4 and 5).
 */
function StrictMode() {
  const { c, t } = useTheme();
  const usage = useUsage();
  const settings = useSettings();
  const chosen = usage.apps.filter((a) => a.selected);
  const entitled = usePremium((p) => p.entitled);
  const freeApp = entitled ? undefined : [...activeApps(usage.apps, false, settings.baseline?.perAppDailyMinutes ?? {}, settings.freeApp)].map((p) => chosen.find((a) => a.package === p)).find((a) => a && a.category !== 'ai');
  // A strict rule can cover any app on the phone.
  const phoneApps = usePhoneApps(usage.apps);
  const ranked = useRankedApps(phoneApps);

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

  const same = (a: HardBlockRule, b: HardBlockRule) =>
    a.enabled === b.enabled && a.trigger === b.trigger && [...a.packages].sort().join() === [...b.packages].sort().join();
  const changed = stored ? !same(rule, stored) : rule.enabled;

  async function saveRules(): Promise<boolean> {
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
    setRule({ ...rule, enabled, packages: enabled ? [...new Set([...(rule.packages.length === 0 ? chosen.map((a) => a.package) : rule.packages), ...(freeApp ? [freeApp.package] : [])])] : rule.packages });
    setSaved(false);
  }

  return (
    <SettingsScreen help="strict"
      backLabel={tr('Rules')}
      title={tr('Locked by itself')}
      subtitle={tr('Your apps close by themselves, and you can’t stop it halfway.')}
      saveLabel={saved ? tr('Rules saved') : tr('Save rules')}
      onSave={() => void saveRules()}
      unsaved={changed}
      saveAndLeave={() => void saveRules().then((ok) => (ok ? router.back() : undefined))}
    >
      <View style={styles.section}>
        <Text accessibilityRole="header" style={[t.label, { color: c.textSecondary }]}>{tr('When?')}</Text>
        <GlassCard style={styles.card}>
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Lock by itself')}</Text>
              <Text style={[t.caption, { color: c.textSecondary }]}>{tr('For the moments you know you will give in.')}</Text>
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
          {entitled ? (
            <>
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
            </>
          ) : (
            <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
              {freeApp ? tr('For {app}, your free app. With Premium, for all your apps.', { app: appName(freeApp.package, freeApp.label) }) : tr('Choose your free app first.')}
            </Text>
          )}
          <Text style={[t.caption, { fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>
            {tr('Switching a rule off, or making it lighter, takes effect tomorrow — so it can’t be undone in a weak moment. Making it firmer works right away.')}
          </Text>
          {pending ? <Chip label={tr('Your change starts tomorrow')} tone="warning" /> : null}
        </GlassCard>
      </View>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textSecondary }]}>{tr('While it’s on')}</Text>
        <Point icon="lock" text={tr('The blocked apps stay closed instead of offering a choice')} />
        <Point icon="lock" text={tr('It can’t be ended early, not even from Today')} />
        <Text style={[t.label, { color: c.textSecondary, marginTop: space.sm }]}>{tr('Always')}</Text>
        <Point icon="shield" color={c.accent} text={tr('Still need an app? Wait {wait} minutes, then it opens for {open}. An urge usually passes while you wait.', { wait: COOLDOWN_STEPS_MIN[0], open: EARLY_OPEN_MIN })} />
        <Point icon="alert" color={c.accent} text={tr('A real emergency? Open the app right away for {open} minutes, once a day.', { open: EMERGENCY_OPEN_MIN })} />
        <Point icon="check" color={c.accent} text={tr('Uninstalling is never blocked — your phone stays yours')} />
      </GlassCard>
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

export default onlySeparate(StrictMode);
