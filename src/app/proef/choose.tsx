import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassCard, Icon, LogoLockup, ScreenBackground } from '@/components';
import { REAL_PACKAGE } from '@/config/trial';
import { tr } from '@/i18n';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { useTrial, type TrialVersion } from '@/store/trial';
import { space, useTheme } from '@/theme';

/** The first screen of the trial app: which of the two versions first? */
export default function Choose() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();

  async function pick(version: TrialVersion) {
    await useTrial.getState().setVersion(version);
    // Two ScreenLimits at once would give two pauses for every app.
    const installed = await PauseLoopNative.getInstalledApps().catch(() => []);
    const both = !useTrial.getState().toldAboutReal && installed.some((a) => a.packageName === REAL_PACKAGE);
    router.replace(both ? '/proef/both' : '/');
  }

  const cards: { version: TrialVersion; title: string; text: string }[] = [
    { version: 'simple', title: tr('Simple'), text: tr('One screen. You set the time and Focus, the rest happens by itself.') },
    { version: 'rules', title: tr('Rules'), text: tr('Three tabs. You see and set every step: pause, limit, block.') },
  ];

  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl }]}>
        <LogoLockup height={30} fontSize={19} />
        <View style={styles.fill} />
        <Text accessibilityRole="header" style={[t.display, { color: c.textPrimary }]}>
          {tr('Which version do you want to try first?')}
        </Text>
        <View style={styles.cards}>
          {cards.map((card) => (
            <Pressable
              key={card.version}
              accessibilityRole="button"
              accessibilityLabel={`${card.title}. ${card.text}`}
              onPress={() => void pick(card.version)}
              style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
            >
              <GlassCard style={styles.card}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[t.title, { color: c.textPrimary }]}>{card.title}</Text>
                  <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>{card.text}</Text>
                </View>
                <Icon name="chev" size={20} color={c.accent} />
              </GlassCard>
            </Pressable>
          ))}
        </View>
        <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>
          {tr('Switching is always possible, in Settings. Your apps and numbers stay.')}
        </Text>
        <View style={styles.fill} />
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.lg },
  fill: { flexGrow: 1 },
  cards: { gap: space.md },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
