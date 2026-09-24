import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { GlassCard, Icon, OnboardingStep, type IconName } from '@/components';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { setupNotifications } from '@/services/notifications';
import { usePermissions } from '@/store/permissions';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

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
      title: tr('Let ScreenLimit notice which app you open'),
      body: tr('This is how a block can step in the moment you open an app — not a minute later.'),
      result: tr('ScreenLimit steps in right away'),
      resultIcon: 'shield',
      cta: tr('Open settings'),
      open: () => PauseLoopNative.openAccessibilitySettings(),
    },
    {
      key: 'usageStats',
      title: tr('Show your screen time honestly'),
      body: tr('Usage access lets ScreenLimit read Android’s own screen-time numbers. It is also the backup if detection is ever switched off.'),
      result: tr('Blocks keep working, even as backup'),
      resultIcon: 'bars',
      cta: tr('Allow usage access'),
      open: () => PauseLoopNative.openUsageAccessSettings(),
    },
    {
      key: 'extras',
      title: tr('Two small extras'),
      body: tr('Showing over other apps puts the block screen on top at once. Notifications bring your check-ins and weekly report.'),
      result: tr('The block screen appears on top'),
      resultIcon: 'check',
      cta: perms.overlay ? tr('Allow notifications') : tr('Allow showing on top'),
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
      ctaLabel={done ? tr('Continue') : page.cta}
      onContinue={() => (done ? next() : void page.open())}
      skipLabel={done ? undefined : tr('Not now')}
      onSkip={next}
      footnote={
        last && !perms.canDetect()
          ? tr('Without one of the first two, ScreenLimit cannot tell when an app opens.')
          : undefined
      }
    >
      <Text style={[t.caption, { fontWeight: '700', color: c.link }]}>
        {done
          ? tr('Permission {step} of {total} · done', { step: index + 1, total: pages.length })
          : tr('Permission {step} of {total}', { step: index + 1, total: pages.length })}
      </Text>

      <GlassCard style={styles.preview}>
        <View style={styles.row}>
          <View style={[styles.tile, { backgroundColor: 'rgba(255,255,255,0.1)' }]}>
            <Icon name="home" size={20} color={c.textPrimary} />
          </View>
          <Text style={[t.heading, { flex: 1, fontSize: 15, color: c.textPrimary }]}>{tr('You open a blocked app')}</Text>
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
          <Text style={[t.heading, { flex: 1, fontSize: 15, color: c.textPrimary }]}>{tr('What can ScreenLimit see?')}</Text>
          <View style={{ transform: [{ rotate: showSees ? '90deg' : '0deg' }] }}>
            <Icon name="chev" size={18} color={c.textSecondary} />
          </View>
        </Pressable>
        {showSees ? (
          <View style={styles.seesBody}>
            {[
              tr('Which app is open. That is all a block needs.'),
              tr('Only with Feed filter on: whether Reels or Shorts is on screen.'),
              tr('Only for websites you block: the address in your browser.'),
              tr('Never messages, never what you type. Nothing leaves your phone.'),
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
          {tr('This build has no native module, so detection is unavailable. Run a development build on a real Android phone.')}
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
