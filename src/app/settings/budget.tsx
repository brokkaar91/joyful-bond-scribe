import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, SelectPill, SettingsScreen, UsageAccessNotice, useNeedsUsageAccess } from '@/components';
import { budgetOptions, suggestedBudget } from '@/lib/budget';
import { formatBudgetLabel, formatMinutes } from '@/lib/format';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/** Settings → Daily budget. */
export default function BudgetSettings() {
  const needsUsage = useNeedsUsageAccess();
  const { c, t } = useTheme();
  const settings = useSettings();
  const usage = useUsage();
  const [budget, setBudget] = useState(settings.budgetMin);

  // Average of the chosen apps over the last 7 full days, from Android's log.
  const average = usage.selectedDailyAvg;
  const suggestion = suggestedBudget(average);
  const options = budgetOptions(average);

  async function save() {
    await settings.setBudgetMin(budget);
    await usage.saveBudget(budget);
    router.back();
  }

  return (
    <SettingsScreen
      backLabel={tr('Settings')}
      title={tr('Daily budget')}
      subtitle={
        needsUsage
          ? tr('Your average comes from your phone’s own screen-time log.')
          : average > 0
          ? tr('Your 7-day average in these apps is {average} a day.', { average: formatMinutes(average) })
          : tr('Not enough data yet. Pick "Measure first" and come back in a week.')
      }
      saveLabel={tr('Save')}
      onSave={() => void save()}
    >
      {needsUsage ? <UsageAccessNotice what={tr('your average')} /> : null}
      <GlassCard style={styles.card}>
        <View style={styles.pills}>
          {options.map((m) => (
            <SelectPill
              key={m}
              label={formatBudgetLabel(m)}
              {...(m === suggestion ? { tag: tr('suggested') } : {})}
              selected={budget === m}
              onPress={() => setBudget(m)}
            />
          ))}
          <SelectPill
            label={tr('Measure first')}
            tag={tr('no budget')}
            selected={budget === 0}
            onPress={() => setBudget(0)}
          />
        </View>
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {tr('At 80% we send one nudge. Once the budget is gone the pause gets longer — it never locks you out.')}
        </Text>
      </GlassCard>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
