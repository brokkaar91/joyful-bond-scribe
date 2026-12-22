import React, { useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AccessibilityFacts,
  ConsentCheck,
  GlassCard,
  Icon,
  OnboardingStep,
  PrimaryButton,
  RestrictedSettingsHelp,
  SettingsHint,
  ShieldSegments,
  TextButton,
  useOnShow,
  type IconName,
} from '@/components';
import { STEP } from '@/lib/onboardingSteps';
import { PROEF } from '@/config/trial';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { openAccessibilityWithConsent } from '@/services/accessibility';
import { setupNotifications } from '@/services/notifications';
import SwitchOn from '@/proef/permissions/SwitchOn';
import { usePermissions } from '@/store/permissions';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

type Row = { key: 'accessibility' | 'overlay' | 'notifications'; icon: IconName; title: string; body: string; on: boolean };

/**
 * NO12 — switch your shield on: the three permissions in one checklist, a
 * third of the shield filling with each. Accessibility first shows Google
 * Play's prominent disclosure in full, with consent, before Android's page
 * (NO12b), and what that page looks like (NO12c). Every one can wait: "Not
 * now" always works, and Today shows later what is still off. We never ask
 * for battery-optimization exemptions (CLAUDE.md rule 4).
 */
export default function Shield() {
  // The trial app asks for one switch, with a picture of what to tap (docs/PROEF.md).
  if (PROEF) return <SwitchOn onBack={() => (router.canGoBack() ? router.back() : undefined)} next={() => router.push('/onboarding/done')} />;
  return <ShieldStep step={STEP.shield} next={() => router.push('/onboarding/done')} />;
}

function ShieldStep({ step, next }: { step: number; next: () => void }) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const perms = usePermissions();
  const [sheet, setSheet] = useState(false);
  const [consent, setConsent] = useState(false);

  useOnShow(
    useCallback(() => {
      void usePermissions.getState().refresh();
    }, []),
  );

  const rows: Row[] = [
    {
      key: 'accessibility',
      icon: 'eye',
      title: tr('See which app opens'),
      body: tr('Accessibility. Only the name of the app in front, never what’s on your screen or what you type.'),
      on: perms.accessibility,
    },
    { key: 'overlay', icon: 'shield', title: tr('Show the pause over it'), body: tr('Display over other apps, so the pause is there at once.'), on: perms.overlay },
    { key: 'notifications', icon: 'msg', title: tr('Your evening reminder'), body: tr('Notifications: check-ins and your weekly report. Never more than you set.'), on: perms.notifications },
  ];
  const allOn = rows.every((r) => r.on);

  async function ask(key: Row['key']) {
    if (key === 'accessibility') {
      setSheet(true);
      return;
    }
    if (key === 'overlay') {
      await PauseLoopNative.openOverlaySettings();
      return;
    }
    const granted = await setupNotifications();
    if (!granted) await PauseLoopNative.openNotificationSettings();
    await perms.refresh();
  }

  function openAccessibility() {
    setSheet(false);
    void openAccessibilityWithConsent();
  }

  const firstOff = rows.find((r) => !r.on);

  return (
    <OnboardingStep
      step={step}
      title={tr('Switch your shield on')}
      subtitle={tr('Three switches, and ScreenLimit can step in at the right moment. Each opens Android’s own setting.')}
      ctaLabel={allOn ? tr('Continue') : tr('Switch on')}
      onContinue={() => (allOn || !firstOff ? next() : void ask(firstOff.key))}
      skipLabel={allOn ? undefined : tr('Not now')}
      onSkip={next}
    >
      <ShieldSegments done={rows.map((r) => r.on)} />

      <GlassCard padded={false} style={styles.list}>
        {rows.map((r, i) => (
          <Pressable
            key={r.key}
            accessibilityRole="button"
            accessibilityState={{ checked: r.on }}
            accessibilityLabel={`${r.title}. ${r.on ? tr('Allowed') : r.body}`}
            disabled={r.on}
            onPress={() => void ask(r.key)}
            style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline }]}
          >
            <View style={[styles.tile, { backgroundColor: r.on ? 'rgba(52,211,153,0.18)' : 'rgba(255,255,255,0.08)' }]}>
              <Icon name={r.on ? 'check' : r.icon} size={20} color={r.on ? c.accent : c.textPrimary} strokeWidth={2} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.heading, { fontSize: 15, color: c.textPrimary }]}>{r.title}</Text>
              <Text style={[t.caption, { fontSize: 13, lineHeight: 18, color: c.textSecondary }]}>{r.on ? tr('Allowed') : r.body}</Text>
            </View>
            {r.on ? null : <Icon name="chev" size={16} color={c.textMuted} />}
          </Pressable>
        ))}
      </GlassCard>

      {!perms.nativeAvailable ? (
        <Text style={[t.caption, { color: c.amber }]}>
          {tr('This build has no native module, so detection is unavailable. Run a development build on a real Android phone.')}
        </Text>
      ) : null}

      <Modal visible={sheet} transparent animationType="slide" onRequestClose={() => setSheet(false)}>
        <View style={styles.scrim}>
          <View style={[styles.sheet, { backgroundColor: '#10131F', borderColor: c.glassBorder, paddingBottom: insets.bottom + space.lg }]}>
            <View style={styles.grip} />
            <ScrollView contentContainerStyle={styles.sheetContent}>
              <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>
                {tr('How ScreenLimit knows when you open an app')}
              </Text>
              <Text style={[t.body, { color: c.textSecondary }]}>{tr("For this we use Android's Accessibility Service. Here's what that means:")}</Text>
              <AccessibilityFacts compact />
              <SettingsHint page={tr('Installed apps')} text={tr('On the next page, tap ScreenLimit, switch it on and allow. ScreenLimit comes back by itself.')} />
              <RestrictedSettingsHelp />
            </ScrollView>
            {/* Always in view, right above the button: no scrolling to find it (Geoff, 2026-10-13). */}
            <ConsentCheck checked={consent} onChange={setConsent} />
            <PrimaryButton label={consent ? tr('Open settings') : tr('Tick the box first')} disabled={!consent} onPress={openAccessibility} />
            <TextButton label={tr('Not now (blocks may come a little later)')} onPress={() => setSheet(false)} />
          </View>
        </View>
      </Modal>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.base, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: MIN_TOUCH + 24, paddingVertical: space.md },
  tile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { maxHeight: '92%', borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.sm },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', marginBottom: space.sm },
  sheetContent: { gap: space.md, paddingBottom: space.md },
});
