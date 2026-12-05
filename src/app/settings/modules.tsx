import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, Segmented, SettingsScreen, Toggle } from '@/components';
import { FEATURES, MODULE_META } from '@/config/features';
import { FIRMNESS_META, type Firmness } from '@/lib/firmness';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * Your pause: how firm it is, and whether it shows a fact. This was the
 * Modules screen, a second list of switches next to each feature's own screen
 * (Geoff, 2026-12-05: "Modules scherm weg"). Every other feature is switched
 * on and off where it lives.
 */
export default function YourPause() {
  const { c, t } = useTheme();
  const settings = useSettings();

  const levels = (['gentle', 'balanced', 'strict'] as Firmness[]).map((f) => ({
    value: f,
    label: FIRMNESS_META[f].label,
  }));

  return (
    <SettingsScreen help="modules"
      backLabel={tr('Settings')}
      title={tr('Your pause')}
      subtitle={tr('How firm the pause is, and what it shows.')}
      saveLabel={tr('Done')}
      onSave={() => router.back()}
    >
      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>{tr('How firm should ScreenLimit be?')}</Text>
        <Segmented
          options={levels}
          value={settings.firmness.scroll}
          onChange={(v) => void settings.setFirmness('scroll', v)}
        />

        {FEATURES.ai ? (
          <>
            <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Think first')}</Text>
            <Segmented
              options={levels}
              value={settings.firmness.ai}
              onChange={(v) => void settings.setFirmness('ai', v)}
            />
          </>
        ) : null}

        <Text style={[t.caption, { color: c.textMuted }]}>
          {tr('Gentle = short pause, easy to skip · Balanced = pause + question · Strict = longer pause, hold to open')}
        </Text>
      </GlassCard>

      {FEATURES.facts ? (
        <GlassCard padded={false}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{MODULE_META.facts.title}</Text>
              <Text style={[t.caption, { color: c.textMuted }]}>{MODULE_META.facts.description}</Text>
            </View>
            <Toggle
              value={settings.modules.facts}
              onChange={(v) => void settings.setModule('facts', v)}
              label={MODULE_META.facts.title}
            />
          </View>
        </GlassCard>
      ) : null}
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
  card: { gap: space.sm },
});
