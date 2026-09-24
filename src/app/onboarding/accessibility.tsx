import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, Icon, OnboardingStep, type IconName } from '@/components';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * O3a — the Google Play prominent disclosure for the AccessibilityService.
 *
 * This wording is a Play requirement AND a promise. Window content is only read
 * when the user switches on Feed filter, Browser AI or blocks a website, and then only for those
 * apps' packages (CLAUDE.md rule 2). `isAccessibilityTool` is not set: we are
 * not an accessibility tool and do not claim to be one.
 */
const ROWS = [
  {
    icon: 'eye' as IconName,
    get label() { return tr('WHAT SCREENLIMIT SEES'); },
    get body() { return tr('Which app you open, and when.'); },
  },
  {
    icon: 'filter' as IconName,
    get label() { return tr('ONLY IF YOU SWITCH IT ON'); },
    get body() { return tr('Feed filter: whether Reels, Shorts or a feed is on screen in the apps you pick. Websites you block and AI sites: only the address in your browser, never the page.'); },
  },
  {
    icon: 'lock' as IconName,
    get label() { return tr('WHAT SCREENLIMIT NEVER DOES'); },
    get body() { return tr('Read your messages or what you type, tap or type for you, or send anything anywhere.'); },
  },
  {
    icon: 'bulb' as IconName,
    get label() { return tr('WHY'); },
    get body() { return tr('Only to step in at the right moment, the way you set it up.'); },
  },
  {
    icon: 'shield' as IconName,
    get label() { return tr('WHERE IT STAYS'); },
    get body() { return tr('Only on your phone. Nothing is shared or sold.'); },
  },
];

export default function AccessibilityDisclosure() {
  const { c, t } = useTheme();
  const [checked, setChecked] = useState(false);

  return (
    <OnboardingStep
      step={4}
      title={tr('How ScreenLimit knows when you open an app')}
      subtitle={tr("For this we use Android's Accessibility Service. Here's what that means:")}
      ctaLabel={checked ? tr('Open settings') : tr('Tick the box first')}
      ctaDisabled={!checked}
      onContinue={() => {
        void PauseLoopNative.openAccessibilitySettings();
        router.push('/onboarding/permissions');
      }}
      skipLabel={tr('Not now (blocks may come a little later)')}
      onSkip={() => router.push('/onboarding/permissions')}
    >
      <GlassCard padded={false} style={styles.list}>
        {ROWS.map((r, i) => (
          <View key={r.label} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline }]}>
            <View style={[styles.tile, { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
              <Icon name={r.icon} size={20} color={c.link} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.label, { fontSize: 11, color: c.textSecondary }]}>{r.label}</Text>
              <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textPrimary }]}>{r.body}</Text>
            </View>
          </View>
        ))}
      </GlassCard>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={tr('I understand, and I allow ScreenLimit to use the Accessibility Service.')}
        onPress={() => setChecked((v) => !v)}
        style={styles.consent}
      >
        <View
          style={[
            styles.box,
            {
              backgroundColor: checked ? c.accent : 'transparent',
              borderColor: checked ? c.accent : c.textMuted,
            },
          ]}
        >
          {checked ? <Icon name="check" size={18} color={c.textOnAccent} strokeWidth={2.6} /> : null}
        </View>
        <Text style={[t.body, styles.consentText, { color: c.textPrimary }]}>
          {tr('I understand, and I allow ScreenLimit to use the Accessibility Service.')}
        </Text>
      </Pressable>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.base, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingVertical: space.md },
  tile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  consent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: MIN_TOUCH,
    paddingVertical: space.sm,
  },
  box: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consentText: { flex: 1 },
});
