import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassButton, GlassCard, Icon, PrimaryButton, SettingsScreen, Toggle } from '@/components';
import { usePact } from '@/deal/usePact';
import { capital, planWhen } from '@/deal/words';
import { tr } from '@/i18n';
import { appsWord, type Plan } from '@/lib/plan';
import { refuseLockedPlan } from '@/services/locks';
import { savePlan } from '@/services/plans';
import { space, useTheme } from '@/theme';
import { Turtle } from '@/turtle';

/** Set times: the hours your apps are closed by themselves (docs/TURTLE.md). A tap opens the sentence. */
export default function Plans() {
  const { c, t } = useTheme();
  const { plans, names, ready, reload } = usePact();

  async function turn(plan: Plan, enabled: boolean) {
    if (refuseLockedPlan(plan)) return;
    await savePlan({ ...plan, enabled });
    await reload();
  }

  return (
    <SettingsScreen backLabel={tr('Today')} title={tr('Your set times')} subtitle={tr('Then your apps are closed, however many minutes you have left.')}>
      {ready && plans.length === 0 ? (
        <GlassCard style={styles.empty}>
          <Turtle pose="read" height={124} move="idle" />
          <Text style={[t.bodyMedium, { textAlign: 'center', color: c.textSecondary }]}>{tr('You have none yet. Handy for studying, dinner or work.')}</Text>
        </GlassCard>
      ) : null}
      {plans.map((plan) => (
        <GlassCard key={plan.id} padded={false} style={styles.card}>
          <Pressable
            accessibilityRole="button"
            accessibilityHint={tr('Tap to change it')}
            onPress={() => router.push({ pathname: '/plan', params: { id: plan.id } })}
            style={({ pressed }) => [styles.words, { opacity: pressed ? 0.7 : plan.enabled ? 1 : 0.55 }]}
          >
            <View style={styles.name}>
              <Text numberOfLines={1} style={[t.heading, { flexShrink: 1, fontSize: 19, lineHeight: 25, color: c.textPrimary }]}>{plan.label}</Text>
              {plan.unbreakable ? <Icon name="lock" size={15} color={c.coralText} strokeWidth={2.4} /> : null}
            </View>
            <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{planWhen(plan)}</Text>
            <Text style={[t.caption, { fontSize: 14, color: c.textSecondary }]}>{capital(appsWord(plan, names))}</Text>
          </Pressable>
          <Toggle value={plan.enabled} label={plan.label} onChange={(on) => void turn(plan, on)} />
        </GlassCard>
      ))}
      {ready && plans.length === 0 ? <PrimaryButton label={tr('Add a set time')} onPress={() => router.push('/plan')} /> : <GlassButton label={tr('Add a set time')} onPress={() => router.push('/plan')} />}
      {/* Two ways to say the same thing would be one too many. */}
      <Text style={[t.caption, { color: c.textMuted }]}>{tr('The night is a rule of your agreement. These are for the hours in between.')}</Text>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: space.md },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingRight: space.base },
  words: { flex: 1, gap: 2, paddingLeft: space.base, paddingVertical: space.md },
  name: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
