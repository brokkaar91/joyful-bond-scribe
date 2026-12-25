import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassButton, GlassCard, Icon, PrimaryButton, SettingsScreen, Toggle } from '@/components';
import { useDeals } from '@/deal/useDeals';
import { WORD_COLOR, capital, planWhen } from '@/deal/words';
import { tr } from '@/i18n';
import { appsWord, type Plan } from '@/lib/plan';
import { refuseLockedPlan } from '@/services/locks';
import { savePlan } from '@/services/plans';
import { space, useTheme } from '@/theme';

/** Set times: the hours your apps are closed by themselves (docs/AFSPRAAK.md). A tap opens the sentence. */
export default function Plans() {
  const { c, t } = useTheme();
  const { plans, names, ready, reload } = useDeals();

  async function turn(plan: Plan, enabled: boolean) {
    if (refuseLockedPlan(plan)) return;
    await savePlan({ ...plan, enabled });
    await reload();
  }

  return (
    <SettingsScreen backLabel={tr('Today')} title={tr('Your set times')} subtitle={tr('Then your apps are closed, however often you may still open them.')}>
      {ready && plans.length === 0 ? <Text style={[t.body, { color: c.textSecondary }]}>{tr('You have none yet.')}</Text> : null}
      {plans.map((plan) => (
        <GlassCard key={plan.id} padded={false} style={styles.card}>
          <Pressable
            accessibilityRole="button"
            accessibilityHint={tr('Tap to change it')}
            onPress={() => router.push({ pathname: '/plan', params: { id: plan.id } })}
            style={({ pressed }) => [styles.words, { opacity: pressed ? 0.7 : plan.enabled ? 1 : 0.55 }]}
          >
            <View style={styles.name}>
              <Text numberOfLines={1} style={[t.heading, { flexShrink: 1, fontSize: 18, lineHeight: 24, color: c.textPrimary }]}>{plan.label}</Text>
              {plan.unbreakable ? <Icon name="lock" size={15} color={WORD_COLOR.from} strokeWidth={2.2} /> : null}
            </View>
            <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{planWhen(plan)}</Text>
            <Text style={[t.caption, { fontSize: 14, color: c.textSecondary }]}>{capital(appsWord(plan, names))}</Text>
          </Pressable>
          <Toggle value={plan.enabled} label={plan.label} onChange={(on) => void turn(plan, on)} />
        </GlassCard>
      ))}
      {ready && plans.length === 0 ? <PrimaryButton label={tr('Add a set time')} onPress={() => router.push('/plan')} /> : <GlassButton label={tr('Add a set time')} onPress={() => router.push('/plan')} />}
      {/* Two ways to say the same thing would be one too many. */}
      <Text style={[t.caption, { color: c.textMuted }]}>{tr('The evening is in the agreement of each app: tap an app on Today for that.')}</Text>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: 22, paddingRight: space.base },
  words: { flex: 1, gap: 2, paddingLeft: space.base, paddingVertical: space.md },
  name: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
