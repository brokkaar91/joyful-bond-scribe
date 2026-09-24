import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Chip, FactCard, GlassCard, Segmented, SettingsScreen, Tile, Toggle } from '@/components';
import { factById } from '@/data/facts';
import { listHardBlockRules, saveHardBlockRule } from '@/db/repositories';
import {
  scheduleRuleChange,
  type HardBlockFirmness,
  type HardBlockRule,
  type HardBlockTrigger,
} from '@/lib/hardBlock';
import { dayKey } from '@/lib/day';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';

const TRIGGERS: { value: HardBlockTrigger; label: string; description: string }[] = [
  { value: 'over-budget-1h', label: 'An hour over budget', description: 'Closed for the rest of the day' },
  { value: 'after-23', label: 'After 23:00', description: 'Until 07:00' },
  { value: 'deep-pause', label: 'During a Deep Pause', description: 'While a session is running' },
  { value: 'always', label: 'Always', description: 'These apps stay closed' },
];

const FIRMNESS: { value: HardBlockFirmness; label: string }[] = [
  { value: 'cooldown15', label: 'Cooldown 15 min' },
  { value: 'until-rule-ends', label: 'Until it ends' },
  { value: 'ask-circle', label: 'Ask your circle' },
];

const RULE_ID = 'primary';

/**
 * H1 — Hard block rules.
 *
 * Turning the block OFF, or making it lighter, only takes effect tomorrow, so it
 * cannot be switched off in a weak moment. Turning it ON is immediate. We never
 * use Device Admin and never prevent uninstalling.
 */
export default function HardBlockSettings() {
  const { c, t } = useTheme();
  const usage = useUsage();
  const [rule, setRule] = useState<HardBlockRule>({
    id: RULE_ID,
    trigger: 'over-budget-1h',
    packages: [],
    firmness: 'until-rule-ends',
    enabled: false,
    effectiveFrom: Date.now(),
  });
  const [pending, setPending] = useState<Date | null>(null);

  useEffect(() => {
    void listHardBlockRules().then((rules) => {
      const found = rules.find((r) => r.id === RULE_ID);
      if (found) setRule(found);
    });
  }, []);

  async function save() {
    const next = scheduleRuleChange(rule, { ...rule }, new Date());
    await saveHardBlockRule(next);
    if (next.effectiveFrom > Date.now()) setPending(new Date(next.effectiveFrom));
    else router.back();
  }

  const fact = factById('aer-2022-own-limits');
  const scrollApps = usage.apps.filter((a) => a.category === 'scroll');

  return (
    <SettingsScreen
      backLabel="Settings"
      title="Hard block"
      subtitle="A firm stop you set in advance, for the moments a pause isn't enough."
      saveLabel="Save"
      onSave={() => void save()}
    >
      <GlassCard style={styles.card}>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={[t.bodyMedium, { color: c.textPrimary }]}>Hard block on</Text>
            <Text style={[t.caption, { color: c.textMuted }]}>
              Off by default. You decide when it applies.
            </Text>
          </View>
          <Toggle
            value={rule.enabled}
            onChange={(v) => setRule({ ...rule, enabled: v })}
            label="Hard block"
          />
        </View>
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>When</Text>
        {TRIGGERS.map((tr) => (
          <Tile
            key={tr.value}
            label={tr.label}
            sublabel={tr.description}
            selected={rule.trigger === tr.value}
            onPress={() => setRule({ ...rule, trigger: tr.value })}
          />
        ))}
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>Which apps</Text>
        <View style={styles.grid}>
          {scrollApps.map((a) => (
            <Tile
              key={a.package}
              label={a.label}
              selected={rule.packages.includes(a.package)}
              onPress={() =>
                setRule({
                  ...rule,
                  packages: rule.packages.includes(a.package)
                    ? rule.packages.filter((p) => p !== a.package)
                    : [...rule.packages, a.package],
                })
              }
              style={styles.tile}
            />
          ))}
        </View>
        <Text style={[t.caption, { color: c.textMuted }]}>
          Messages, calls, maps and banking are never blocked.
        </Text>
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>How firm</Text>
        <Segmented
          options={FIRMNESS}
          value={rule.firmness}
          onChange={(v) => setRule({ ...rule, firmness: v })}
        />
        <Text style={[t.caption, { color: c.textSecondary }]}>
          There is always an emergency unlock: once a day, hold for 5 seconds.
        </Text>
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.body, { color: c.textPrimary }]}>
          Turning the hard block <Text style={styles.bold}>off</Text>, or making it lighter, takes
          effect <Text style={styles.bold}>tomorrow</Text>. That way you can&apos;t switch it off in
          a weak moment. Making it firmer works right away.
        </Text>
        {pending ? (
          <Chip label={`Your change starts on ${dayKey(pending)}`} tone="warning" />
        ) : null}
      </GlassCard>

      <Text style={[t.caption, { color: c.textMuted }]}>
        Being honest about the limits: you can still switch off our permissions or uninstall
        Screenlimit. We will never stop you doing either.
      </Text>

      {fact ? <FactCard fact={fact} compact /> : null}
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rowText: { flex: 1, gap: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { flexGrow: 1, flexBasis: '45%' },
  bold: { fontWeight: '700' },
});
