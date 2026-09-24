import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { GlassCard, Icon, OnboardingStep, type IconName } from '@/components';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { setupNotifications } from '@/services/notifications';
import { usePermissions } from '@/store/permissions';
import { MIN_TOUCH, space, useTheme } from '@/theme';

type Page = {
  key: 'accessibility' | 'usageStats' | 'extras';
  title: string;
  body: string;
  result: string;
  resultIcon: IconName;
  cta: string;
  open: () => Promise<void>;
};

/**
 * O3b — permissions, one per screen (v2), each with what it does for you.
 *
 * Usage access matters even with accessibility granted: it is the fallback path
 * (CLAUDE.md rule 3) and the only source of the 7-day history the onboarding
 * projections need. We never ask for battery-optimisation exemptions.
 */
export default function Permissions() {
  const { c, t } = useTheme();
  const perms = usePermissions();
  const [index, setIndex] = useState(0);
  const [showSees, setShowSees] = useState(false);

  useFocusEffect(
    React.useCallback(() => {
      void perms.refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const pages: Page[] = [
    {
      key: 'accessibility',
      title: 'Let ScreenLimit notice which app you open',
      body: 'This is how a block can step in the moment you open an app — not a minute later.',
      result: 'ScreenLimit steps in right away',
      resultIcon: 'shield',
      cta: 'Open settings',
      open: () => PauseLoopNative.openAccessibilitySettings(),
    },
    {
      key: 'usageStats',
      title: 'Show your screen time honestly',
      body: 'Usage access lets ScreenLimit read Android’s own screen-time numbers. It is also the backup if detection is ever switched off.',
      result: 'Blocks keep working, even as backup',
      resultIcon: 'bars',
      cta: 'Allow usage access',
      open: () => PauseLoopNative.openUsageAccessSettings(),
    },
    {
      key: 'extras',
      title: 'Two small extras',
      body: 'Showing over other apps puts the block screen on top at once. Notifications bring your check-ins and weekly report.',
      result: 'The block screen appears on top',
      resultIcon: 'check',
      cta: perms.overlay ? 'Allow notifications' : 'Allow showing on top',
      open: async () => {
        if (!perms.overlay) {
          await PauseLoopNative.openOverlaySettings();
          return;
        }
        const granted = await setupNotifications();
        if (!granted) await PauseLoopNative.openNotificationSettings();
      },
    },
  ];

  const granted: Record<Page['key'], boolean> = {
    accessibility: perms.accessibility,
    usageStats: perms.usageStats,
    extras: perms.overlay && perms.notifications,
  };

  // Start on the first permission that is still missing (the disclosure before
  // this screen usually took care of accessibility already).
  useEffect(() => {
    const first = pages.findIndex((p) => !granted[p.key]);
    setIndex(first === -1 ? pages.length - 1 : first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perms.checked]);

  const page = pages[index]!;
  const done = granted[page.key];
  const last = index === pages.length - 1;

  function next() {
    if (last) router.push('/onboarding/screen-time');
    else setIndex(index + 1);
  }

  return (
    <OnboardingStep
      step={5}
      title={page.title}
      subtitle={page.body}
      ctaLabel={done ? 'Continue' : page.cta}
      onContinue={() => (done ? next() : void page.open())}
      skipLabel={done ? undefined : 'Not now'}
      onSkip={next}
      footnote={
        last && !perms.canDetect()
          ? 'Without one of the first two, ScreenLimit cannot tell when an app opens.'
          : undefined
      }
    >
      <Text style={[t.caption, { fontWeight: '700', color: c.link }]}>
        Permission {index + 1} of {pages.length}
        {done ? ' · done' : ''}
      </Text>

      <GlassCard style={styles.preview}>
        <View style={styles.row}>
          <View style={[styles.tile, { backgroundColor: 'rgba(255,255,255,0.1)' }]}>
            <Icon name="home" size={20} color={c.textPrimary} />
          </View>
          <Text style={[t.heading, { flex: 1, fontSize: 15, color: c.textPrimary }]}>You open a blocked app</Text>
        </View>
        <View style={[styles.line, { backgroundColor: 'rgba(255,255,255,0.2)' }]} />
        <View style={styles.row}>
          <View style={[styles.tile, { backgroundColor: 'rgba(52,211,153,0.18)' }]}>
            <Icon name={done ? 'check' : page.resultIcon} size={20} color={c.accent} strokeWidth={2} />
          </View>
          <Text style={[t.heading, { flex: 1, fontSize: 15, color: c.textPrimary }]}>{page.result}</Text>
        </View>
      </GlassCard>

      <GlassCard padded={false} style={styles.sees}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showSees }}
          onPress={() => setShowSees((v) => !v)}
          style={styles.seesHead}
        >
          <Text style={[t.heading, { flex: 1, fontSize: 15, color: c.textPrimary }]}>What can ScreenLimit see?</Text>
          <View style={{ transform: [{ rotate: showSees ? '90deg' : '0deg' }] }}>
            <Icon name="chev" size={18} color={c.textSecondary} />
          </View>
        </Pressable>
        {showSees ? (
          <View style={styles.seesBody}>
            {[
              'Which app is open. That is all a block needs.',
              'Only with Feed filter on: whether Reels or Shorts is on screen.',
              'Only for websites you block: the address in your browser.',
              'Never messages, never what you type. Nothing leaves your phone.',
            ].map((line) => (
              <View key={line} style={styles.bullet}>
                <Icon name="eye" size={16} color={c.textSecondary} />
                <Text style={[t.caption, { flex: 1, fontSize: 14, lineHeight: 20, color: '#C9D0E0' }]}>{line}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </GlassCard>

      {!perms.nativeAvailable ? (
        <Text style={[t.caption, { color: c.amber }]}>
          This build has no native module, so detection is unavailable. Run a development build on a
          real Android phone.
        </Text>
      ) : null}
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  preview: { gap: space.md, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  line: { width: 2, height: 16, marginLeft: 19 },
  sees: { borderRadius: 20, paddingHorizontal: space.base },
  seesHead: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.sm, minWidth: MIN_TOUCH },
  seesBody: { gap: space.sm, paddingBottom: space.base },
  bullet: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
});
