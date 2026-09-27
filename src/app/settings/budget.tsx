import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, SelectPill, SettingsScreen, UsageAccessNotice, useNeedsUsageAccess } from '@/components';
import { listHardBlockRules } from '@/db/repositories';
import { budgetOptions, suggestedBudget } from '@/lib/budget';
import { ruleInForce } from '@/lib/hardBlock';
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
  // The budget in use stays pickable even when the average has moved on.
  const options = [...new Set([...budgetOptions(average), ...(settings.budgetMin > 0 ? [settings.budgetMin] : [])])].sort(
    (a, b) => a - b,
  );

  // A strict "an hour over my limit" rule keeps today's lower limit until
  // tomorrow (src/db/repositories.ts getStrictBudget), so say so when raising.
  const [strictRule, setStrictRule] = useState(false);
  useEffect(() => {
    void listHardBlockRules().then((rules) =>
      setStrictRule(rules.some((r) => r.trigger === 'over-budget-1h' && ruleInForce(r, new Date()))),
    );
  }, []);
  const raising = settings.budgetMin > 0 && (budget === 0 || budget > settings.budgetMin);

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
        {strictRule && raising ? (
          <Text style={[t.caption, { color: c.amber }]}>
            {tr('Your strict rule keeps today’s limit until tomorrow, so it can’t be undone in a weak moment.')}
          </Text>
        ) : null}
      </GlassCard>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
