import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GuardedApps, Icon, LogoLockup, PrimaryButton, Reveal, ScreenBackground, useIntro } from '@/components';
import { SCROLL_PACKAGES } from '@/data/apps';
import { language, tr } from '@/i18n';
import { LANGUAGES, languageName } from '@/i18n/detect';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, space, useTheme } from '@/theme';

/** The apps that pull hardest, in the order we show them when we can't see which are installed. */
const FALLBACK = ['com.instagram.android', 'com.zhiliaoapp.musically', 'com.google.android.youtube', 'com.snapchat.android', 'com.reddit.frontpage', 'com.twitter.android'];

/** The whole app in one picture, before anything is asked: the apps on this phone, and the turtle who steps in between. */
export default function Welcome() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const setLanguage = useSettings((s) => s.setLanguage);
  const play = useIntro();
  const [picking, setPicking] = useState(false);
  const [apps, setApps] = useState(() => FALLBACK.map((pkg) => ({ pkg, label: SCROLL_PACKAGES[pkg] ?? pkg })));

  // The apps that pull and are really on this phone, when Android lets us see them.
  useEffect(() => {
    void PauseLoopNative.getInstalledApps()
      .then((installed) => {
        const mine = installed.filter((a) => a.packageName in SCROLL_PACKAGES).map((a) => ({ pkg: a.packageName, label: a.label }));
        if (mine.length >= 3) setApps(mine.slice(0, 6));
      })
      .catch(() => undefined);
  }, []);

  const room = height - insets.top - insets.bottom;
  const size = Math.min(width - 96, room < 640 ? 210 : room < 740 ? 250 : 300);
  return (
    <ScreenBackground>
      <ScrollView style={{ marginTop: insets.top }} contentContainerStyle={styles.content}>
        <View style={styles.top}>
          <LogoLockup height={38} fontSize={22} />
          {/* A globe and the language's own name, so anyone sees this is where the language changes. */}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: picking }}
            accessibilityLabel={`${tr('Language')}: ${languageName(language())}`}
            onPress={() => setPicking((p) => !p)}
            style={[styles.lang, { borderColor: c.glassBorder, backgroundColor: c.glass }]}
          >
            <Icon name="globe" size={17} color={c.link} strokeWidth={2.2} />
            <Text style={[t.bodyMedium, { fontSize: 15, lineHeight: 20, color: c.textPrimary }]}>{languageName(language())}</Text>
            <Icon name="chevDown" size={14} color={c.textSecondary} strokeWidth={2.4} />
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
                <Text style={[t.bodyMedium, { fontSize: 15, lineHeight: 20, color: c.textPrimary }]}>{languageName(l)}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <View style={styles.art}>
          <GuardedApps apps={apps} size={size} play={play} />
        </View>

        <Reveal play={play} delay={1500} style={styles.text}>
          <Text accessibilityRole="header" style={[t.display, { fontSize: 36, lineHeight: 41, textAlign: 'center', color: c.textPrimary }]}>{tr('Take back your life.')}</Text>
          <Text style={[t.bodyMedium, { fontSize: 17, lineHeight: 24, textAlign: 'center', color: c.textSecondary }]}>
            {tr('A turtle guards your apps with his shield. And you play the only game you win by putting your phone away.')}
          </Text>
        </Reveal>
      </ScrollView>
      {/* Outside the part that scrolls: on a small phone the button would start under Android's own buttons. */}
      <Reveal play={play} delay={1900} style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>
        <PrimaryButton label={tr('Let’s go')} onPress={() => router.push('/onboarding/access')} />
        <View style={styles.trust}>
          <Icon name="lock" size={15} color={c.textSecondary} strokeWidth={2.4} />
          <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Your screen time stays on your phone.')}</Text>
        </View>
      </Reveal>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.base, gap: space.base },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  langs: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: space.sm },
  lang: { minHeight: MIN_TOUCH, flexDirection: 'row', gap: 6, borderRadius: 24, borderWidth: 2, borderBottomWidth: 4, paddingHorizontal: 13, alignItems: 'center', justifyContent: 'center' },
  art: { flexGrow: 1, justifyContent: 'center', paddingVertical: space.lg },
  text: { gap: space.sm },
  footer: { paddingHorizontal: space.xl, paddingTop: space.sm, gap: space.md },
  trust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
