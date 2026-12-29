import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard, SelectPill, SettingsScreen } from '@/components';
import { FROM_AGE } from '@/config/brand';
import { tr } from '@/i18n';
import { AGE_RANGES } from '@/lib/years';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';

/**
 * Settings → Your age. The years projection ("… years by age 80") depends on
 * it; it used to be asked once during setup — and never, when setup was
 * skipped without usage access.
 */
export default function AgeSettings() {
  const { c, t } = useTheme();
  const settings = useSettings();

  return (
    <SettingsScreen
      backLabel={tr('Settings')}
      title={tr('Your age')}
      subtitle={tr('Only used to work out what your screen time adds up to by age 80. It stays on your phone.')}
    >
      <GlassCard style={styles.card}>
        <View style={styles.pills}>
          {AGE_RANGES.map((r) => (
            <SelectPill
              key={r.label}
              label={r.label}
              selected={settings.age === r.age}
              onPress={() => void settings.setAge(r.age)}
            />
          ))}
        </View>
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {tr('Turtle Mode is for everyone aged {age} and over.', { age: FROM_AGE })}
        </Text>
      </GlassCard>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
