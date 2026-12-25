import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard, SettingsScreen, Toggle } from '@/components';
import { FEATURES, MODULE_META } from '@/config/features';
import { formatHour } from '@/lib/format';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { onlySeparate } from '@/deal/onlySeparate';
import { tr } from '@/i18n';

/**
 * Your pause: how it works, looks and feels. One pause for everyone since
 * 2026-12-25 (the choice Gentle / Balanced / Firm was confusing). This was the
 * Modules screen, a second list of switches next to each feature's own screen
 * (Geoff, 2026-12-05: "Modules scherm weg"). Every other feature is switched
 * on and off where it lives.
 */
function YourPause() {
  const { c, t } = useTheme();
  const settings = useSettings();

  // Everything about how the pause looks and feels, in one place (they used to
  // be loose switches in Settings).
  const switches = [
    // Only Think first still shows a fact (2026-12-24).
    ...(FEATURES.facts && FEATURES.ai
      ? [{ title: MODULE_META.facts.title, text: MODULE_META.facts.description, value: settings.modules.facts, onChange: (v: boolean) => void settings.setModule('facts', v) }]
      : []),
    { title: tr('Evening mode'), text: tr('A darker pause after {time}', { time: formatHour(23) }), value: settings.nightModeEnabled, onChange: (v: boolean) => void settings.setNightMode(v) },
    { title: tr('Vibration'), text: tr('A small tick at each breath'), value: settings.hapticsEnabled, onChange: (v: boolean) => void settings.setHaptics(v) },
  ];

  return (
    <SettingsScreen help="modules"
      backLabel={tr('Rules')}
      title={tr('Your pause')}
      subtitle={tr('Each time you open one of your apps, you take a breath first. The pause gets a bit longer each time you open that app today, and tomorrow it starts short again.')}
    >
      <GlassCard padded={false}>
        {switches.map((s, i) => (
          <View key={s.title} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline }]}>
            <View style={styles.rowText}>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{s.title}</Text>
              <Text style={[t.caption, { color: c.textMuted }]}>{s.text}</Text>
            </View>
            <Toggle value={s.value} onChange={s.onChange} label={s.title} />
          </View>
        ))}
      </GlassCard>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.base,
    paddingVertical: space.md,
    minHeight: 64,
  },
  rowText: { flex: 1, gap: 2 },
});

export default onlySeparate(YourPause);
