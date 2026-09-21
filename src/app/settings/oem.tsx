import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassButton, GlassCard, SettingsScreen } from '@/components';
import { guideFor, OEM_GUIDES, type OemGuide } from '@/data/oem';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { space, useTheme } from '@/theme';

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
    <SettingsScreen
      backLabel="Settings"
      title="Keep PauseLoop8 running"
      subtitle="Some phones switch background apps off to save battery. When that happens the pause stops appearing."
    >
      {guide ? (
        <GlassCard style={styles.card}>
          <Text style={[t.heading, { color: c.textPrimary }]}>Your phone: {guide.name}</Text>
          {guide.steps.map((step, i) => (
            <View key={step} style={styles.step}>
              <Text style={[t.caption, { color: c.accentViolet }]}>{i + 1}</Text>
              <Text style={[t.body, styles.stepText, { color: c.textPrimary }]}>{step}</Text>
            </View>
          ))}
          <GlassButton
            label="Open the right setting"
            onPress={() => {
              void (async () => {
                const opened = await PauseLoopNative.openOemAutostartSettings();
                if (!opened) await PauseLoopNative.openNotificationSettings();
              })();
            }}
          />
        </GlassCard>
      ) : (
        <GlassCard style={styles.card}>
          <Text style={[t.heading, { color: c.textPrimary }]}>
            {manufacturer ? `We have no guide for ${manufacturer} yet` : 'Checking your phone…'}
          </Text>
          <Text style={[t.body, { color: c.textSecondary }]}>
            Look for &quot;Battery&quot;, &quot;Autostart&quot; or &quot;Background usage&quot; in
            Settings, and allow PauseLoop8 to keep running.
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
        PauseLoop8 will never ask to be exempt from battery optimisation, and never uses Device
        Admin. Your phone stays yours.
      </Text>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  step: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  stepText: { flex: 1 },
});
