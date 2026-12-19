import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppOrbit, Icon, LogoLockup, PrimaryButton, Reveal, ScreenBackground, useIntro } from '@/components';
import { SCROLL_PACKAGES } from '@/data/apps';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { language, tr } from '@/i18n';
import { LANGUAGES, languageName } from '@/i18n/detect';

/** The apps that pull hardest, in the order we show them when we can't see which are installed. */
const FALLBACK = ['com.instagram.android', 'com.zhiliaoapp.musically', 'com.google.android.youtube', 'com.snapchat.android', 'com.reddit.frontpage', 'com.twitter.android'];

/**
 * NO1 — Welcome (Geoff, 2026-10-06). The promise in one picture before
 * anything is asked: the apps on this phone pulled to the middle, the way they
 * feel, until the shield appears and pushes them back where they belong.
 */
export default function Welcome() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const setLanguage = useSettings((s) => s.setLanguage);
  const play = useIntro();
  // The phone's language first; the others are one tap away, each in its own name.
  const [picking, setPicking] = useState(false);
  const [apps, setApps] = useState(() => FALLBACK.map((pkg) => ({ pkg, label: SCROLL_PACKAGES[pkg] ?? pkg })));

  // The pull apps really on this phone, when Android lets us see them.
  useEffect(() => {
    void PauseLoopNative.getInstalledApps()
      .then((installed) => {
        const mine = installed.filter((a) => a.packageName in SCROLL_PACKAGES).map((a) => ({ pkg: a.packageName, label: a.label }));
        if (mine.length >= 3) setApps(mine.slice(0, 6));
      })
      .catch(() => undefined);
  }, []);

  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.xl }]}>
        <View style={styles.top}>
          <LogoLockup height={30} fontSize={19} />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: picking }}
            accessibilityLabel={`${tr('Language')}: ${languageName(language())}`}
            onPress={() => setPicking((p) => !p)}
            style={[styles.lang, styles.langButton, { borderColor: c.glassBorder, backgroundColor: c.glass }]}
          >
            {/* A globe and the language's own name, so anyone sees this is where the language changes. */}
            <Icon name="globe" size={16} color={c.textSecondary} />
            <Text style={[t.button, { fontSize: 14, color: c.textPrimary }]}>{languageName(language())}</Text>
            <Icon name="chevDown" size={14} color={c.textSecondary} />
          </Pressable>
        </View>
        {picking ? (
          <View style={styles.langs}>
            {LANGUAGES.filter((l) => l !== language()).map((l) => (
              <Pressable
                key={l}
                accessibilityRole="button"
                onPress={() => {
                  setPicking(false);
                  void setLanguage(l);
                }}
                style={[styles.lang, { borderColor: c.glassBorder, backgroundColor: c.glass }]}
              >
                <Text style={[t.button, { fontSize: 14, color: c.textPrimary }]}>{languageName(l)}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <AppOrbit apps={apps} />

        <Reveal play={play} delay={2300} style={styles.text}>
          <Text accessibilityRole="header" style={[t.display, { fontSize: 34, lineHeight: 38, color: c.textPrimary }]}>
            {tr('Less scrolling.')}
            {'\n'}
            {tr('More living.')}
          </Text>
          {/* The English call that goes with the slogan (Geoff, 2026-12-19); the other
              languages have their own slogan and no call line. */}
          {language() === 'en' ? (
            <Text style={[t.heading, { fontSize: 20, color: c.accent }]}>Take back your life.</Text>
          ) : null}
          {/* The app in one sentence, the same on Today and in the store (Geoff, 2026-12-05). */}
          <Text style={[t.bodyMedium, { fontSize: 17, lineHeight: 24, color: c.textPrimary }]}>
            {tr('A pause before your apps, and blocks whenever you want.')}
          </Text>
          <Text style={[t.body, { color: c.textSecondary }]}>
            {tr('Let’s look at what your phone takes from you. Then we win some of it back. Two minutes.')}
          </Text>
        </Reveal>

        <View style={styles.spacer} />

        <Reveal play={play} delay={2700} style={styles.text}>
          <PrimaryButton label={tr('See what my phone takes')} onPress={() => router.push('/onboarding/access')} />
          <View style={styles.trust}>
            <Icon name="lock" size={16} color={c.textSecondary} />
            <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Your screen time stays on your phone.')}</Text>
          </View>
        </Reveal>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.lg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  langs: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: space.sm },
  langButton: { flexDirection: 'row', gap: 6 },
  lang: { minHeight: MIN_TOUCH, borderRadius: 999, borderWidth: 1, paddingHorizontal: space.base, alignItems: 'center', justifyContent: 'center' },
  text: { gap: space.md },
  spacer: { flexGrow: 1 },
  trust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
});
