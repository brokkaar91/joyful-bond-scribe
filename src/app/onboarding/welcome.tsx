import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, GlassCard, Icon, LogoLockup, PrimaryButton, ScreenBackground, TextButton, type IconName } from '@/components';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { language, tr } from '@/i18n';

const FEATURES: { icon: IconName; color: 'accent' | 'violet' | 'link'; title: string; body: string }[] = [
  {
    icon: 'shield',
    color: 'accent',
    get title() { return tr('Block apps and websites'); },
    get body() { return tr('At bedtime, while you work, or whenever you need a break.'); },
  },
  {
    icon: 'filter',
    color: 'link',
    get title() { return tr('Keep the app, lose the feed'); },
    get body() { return tr('Messages stay. Reels, Shorts and For You go.'); },
  },
  {
    icon: 'bulb',
    color: 'violet',
    get title() { return tr('Think before you ask AI'); },
    get body() { return tr('One question first: can you do this yourself?'); },
  },
];

/**
 * O1 — Welcome (v2). Shows what the app does before it asks for anything: a
 * real block screen in miniature, then the three things it does.
 */
export default function Welcome() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const tone = { accent: c.accent, violet: '#D8B4FE', link: c.link };
  const setLanguage = useSettings((s) => s.setLanguage);
  // English first; the other language is one tap away, in its own name.
  const other = language() === 'nl' ? 'en' : 'nl';

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl },
        ]}
      >
        <View style={styles.top}>
          <LogoLockup height={32} fontSize={20} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={other === 'nl' ? 'Nederlands' : 'English'}
            onPress={() => void setLanguage(other)}
            style={[styles.lang, { borderColor: c.glassBorder, backgroundColor: c.glass }]}
          >
            <Text style={[t.button, { fontSize: 14, color: c.textSecondary }]}>{other === 'nl' ? 'Nederlands' : 'English'}</Text>
          </Pressable>
        </View>

        <View
          accessible
          accessibilityLabel={tr('Example: when you open Instagram at bedtime, ScreenLimit shows a block screen with a Close Instagram button.')}
          style={styles.hero}
        >
          <GlassCard style={[styles.preview, { backgroundColor: 'rgba(17,22,36,0.9)' }]}>
            <View style={styles.previewTop}>
              <Icon name="moon" size={14} color={c.textSecondary} />
              <Text style={[t.caption, { fontSize: 12, color: c.textSecondary }]}>{tr('Bedtime · until 07:00')}</Text>
            </View>
            <View style={styles.previewApp}>
              <AppIcon packageName="com.instagram.android" label="Instagram" size={40} />
              <Text style={[t.stat, { flex: 1, color: c.textPrimary }]}>{tr('Instagram is paused')}</Text>
            </View>
            <View style={[styles.previewBtn, { backgroundColor: c.accent }]}>
              <Text style={[t.button, { fontSize: 14, color: c.textOnAccent }]}>{tr('Close Instagram')}</Text>
            </View>
          </GlassCard>
          <TextButton
            label={tr('Try the pause first · 10 seconds')}
            onPress={() => router.push({ pathname: '/pause/pause', params: { demo: '1' } })}
          />
        </View>

        <Text style={[t.display, { fontSize: 36, lineHeight: 40, color: c.textPrimary }]}>
          {tr('Use your phone.')}
          {'\n'}
          {tr('Don’t let it use you.')}
        </Text>

        <View style={styles.features}>
          {FEATURES.map((f) => (
            <View key={f.title} style={styles.feature}>
              <View style={[styles.featureIcon, { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
                <Icon name={f.icon} size={22} color={tone[f.color]} strokeWidth={2.1} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[t.heading, { color: c.textPrimary }]}>{f.title}</Text>
                <Text style={[t.caption, { fontSize: 14, lineHeight: 19, color: c.textSecondary }]}>{f.body}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.spacer} />

        <PrimaryButton label={tr('Get started · 2 minutes')} onPress={() => router.push('/onboarding/screen-time')} />
        <View style={styles.trust}>
          <Icon name="lock" size={16} color={c.textSecondary} />
          <Text style={[t.caption, { color: c.textSecondary }]}>{tr('No account. Everything stays on your phone.')}</Text>
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.xl },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  lang: { minHeight: MIN_TOUCH, borderRadius: 999, borderWidth: 1, paddingHorizontal: space.base, alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center', paddingVertical: space.sm, gap: space.sm },
  preview: {
    width: '88%',
    gap: space.md,
    borderRadius: 26,
    transform: [{ rotate: '-2deg' }],
  },
  previewTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  previewApp: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  previewBtn: { minHeight: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  features: { gap: space.lg },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  featureIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  spacer: { flexGrow: 1 },
  trust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
});
