import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { GlassButton, GlassCard, SettingsScreen } from '@/components';
import { guideFor, OEM_GUIDES, type OemGuide } from '@/data/oem';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/** Keep it running: per-brand battery guidance. */
export default function Oem() {
  const { c, t } = useTheme();
  const [guide, setGuide] = useState<OemGuide | null>(null);
  const [manufacturer, setManufacturer] = useState('');

  useEffect(() => {
    void PauseLoopNative.getOemName().then((name) => {
      setManufacturer(name);
      setGuide(guideFor(name));
    });
  }, []);

  const others = OEM_GUIDES.filter((g) => g !== guide);

  return (
    <SettingsScreen help="oem"
      backLabel={tr('Settings')}
      title={tr('Keep ScreenLimit running')}
      subtitle={tr('Some phones switch background apps off to save battery. When that happens the pause stops appearing.')}
    >
      {guide ? (
        <GlassCard style={styles.card}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Your phone: {name}', { name: guide.name })}</Text>
          {guide.steps.map((step, i) => (
            <View key={step} style={styles.step}>
              <Text style={[t.caption, { color: c.accent }]}>{i + 1}</Text>
              <Text style={[t.body, styles.stepText, { color: c.textPrimary }]}>{step}</Text>
            </View>
          ))}
          <GlassButton
            label={tr('Open the right setting')}
            onPress={() => {
              void (async () => {
                const opened = await PauseLoopNative.openOemAutostartSettings();
                // ScreenLimit's own page in Android's settings: Battery is on it.
                if (!opened) await Linking.openSettings();
              })();
            }}
          />
        </GlassCard>
      ) : (
        <GlassCard style={styles.card}>
          <Text style={[t.heading, { color: c.textPrimary }]}>
            {manufacturer ? tr('We have no guide for {manufacturer} yet', { manufacturer }) : tr('Checking your phone…')}
          </Text>
          <Text style={[t.body, { color: c.textSecondary }]}>
            {tr('Look for "Battery", "Autostart" or "Background usage" in Settings, and allow ScreenLimit to keep running.')}
          </Text>
        </GlassCard>
      )}

      {others.map((g) => (
        <GlassCard key={g.name} style={styles.card}>
          <Text style={[t.heading, { color: c.textSecondary }]}>{g.name}</Text>
          {g.steps.map((step) => (
            <Text key={step} style={[t.caption, { color: c.textMuted }]}>
              · {step}
            </Text>
          ))}
        </GlassCard>
      ))}

      <Text style={[t.caption, { color: c.textMuted }]}>
        {tr('ScreenLimit will never ask to be exempt from battery optimization, and never uses Device Admin. Your phone stays yours.')}
      </Text>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  step: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  stepText: { flex: 1 },
});
