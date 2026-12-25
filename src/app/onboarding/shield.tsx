import React, { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import {
  AccessibilityFacts,
  BottomSheet,
  ConsentCheck,
  GlassCard,
  Icon,
  OnboardingStep,
  PrimaryButton,
  RestrictedSettingsHelp,
  SettingsPhone,
  ShieldSegments,
  TextButton,
  useOnShow,
  type IconName,
} from '@/components';
import { DEAL_DEFAULT } from '@/config/trial';
import { timersTotal } from '@/lib/appTimers';
import { STEP } from '@/lib/onboardingSteps';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { openAccessibilityWithConsent } from '@/services/accessibility';
import { usePermissions } from '@/store/permissions';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

type Row = { key: 'usage' | 'accessibility'; icon: IconName; title: string; body: string; on: boolean };
/** why: Google's explanation and a yes. how: what to tap on Android's pages. backup: the way without the Accessibility Service. */
type Sheet = 'why' | 'how' | 'backup' | null;

/**
 * NO12 — switch your shield on. Two switches in the whole setup (Geoff,
 * 2026-12-24): usage access, which most people gave at the start, and the
 * Accessibility Service. With that one on Android lets the pause come up
 * without "display over other apps", so that is asked only from whoever says
 * no to it (CLAUDE.md rule 3), and notifications are asked later, on Today
 * (NotificationsSheet). Accessibility first shows Google Play's prominent
 * disclosure in full, with consent, before Android's page (NO12b). "Not now"
 * always works, and Today shows later what is still off. We never ask for
 * battery-optimization exemptions (CLAUDE.md rule 4).
 */
export default function ShieldStep() {
  const { c, t } = useTheme();
  const perms = usePermissions();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [consent, setConsent] = useState(false);

  useOnShow(
    useCallback(() => {
      void usePermissions.getState().refresh();
    }, []),
  );

  const rows: Row[] = [
    {
      key: 'usage',
      icon: 'bars',
      title: tr('Count your minutes'),
      body: DEAL_DEFAULT ? tr('Usage access. Android’s own count, so you see what it brings you.') : tr('Usage access. Android’s own count, so your limits are right.'),
      on: perms.usageStats,
    },
    {
      key: 'accessibility',
      icon: 'eye',
      title: tr('See which app opens'),
      body: tr('Accessibility. Only the name of the app in front, never what’s on your screen or what you type.'),
      on: perms.accessibility,
    },
  ];
  const allOn = rows.every((r) => r.on);
  const firstOff = rows.find((r) => !r.on);
  const backupOn = perms.usageStats && perms.overlay;
  // The widget shows what is left of the limits, so it needs both: a limit, and usage access to measure.
  const hasTimers = useSettings((s) => timersTotal(s.appTimers) > 0);
  // With one agreement per app it shows the turns, which every chosen app has.
  const hasApps = useUsage((s) => s.apps.some((a) => a.selected));
  const hasLimits = DEAL_DEFAULT ? hasApps : hasTimers;
  const next = useCallback(() => {
    setSheet(null);
    router.push(Platform.OS === 'android' && perms.usageStats && hasLimits ? '/onboarding/widget' : '/onboarding/done');
  }, [perms.usageStats, hasLimits]);

  // Both switches of the backup are on: back from Android's page, straight on.
  useEffect(() => {
    if (sheet === 'backup' && backupOn) next();
  }, [sheet, backupOn, next]);

  function ask(key: Row['key']) {
    if (key === 'accessibility') setSheet('why');
    else void PauseLoopNative.openUsageAccessSettings();
  }

  /** "Not now": without the Accessibility Service there is a slower way, when it can work at all. */
  function notNow() {
    if (perms.accessibility || backupOn || !perms.nativeAvailable) next();
    else setSheet('backup');
  }

  return (
    <OnboardingStep
      step={STEP.shield}
      title={allOn ? tr('Your shield is on') : tr('Switch your shield on')}
      subtitle={
        allOn
          ? tr('That was all. ScreenLimit now steps in the moment you open one of your apps.')
          : perms.usageStats
            ? tr('One more switch, and ScreenLimit steps in the moment you open one of your apps.')
            : tr('Two switches, and ScreenLimit steps in the moment you open one of your apps.')
      }
      ctaLabel={firstOff ? tr('Switch on') : tr('Continue')}
      onContinue={() => (firstOff ? ask(firstOff.key) : next())}
      skipLabel={allOn ? undefined : tr('Not now')}
      onSkip={notNow}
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
            onPress={() => ask(r.key)}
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

      <BottomSheet
        visible={sheet !== null}
        onClose={() => setSheet(null)}
        footer={
          sheet === 'backup' ? (
            <>
              <PrimaryButton
                label={tr('Open settings')}
                onPress={() => void (perms.usageStats ? PauseLoopNative.openOverlaySettings() : PauseLoopNative.openUsageAccessSettings())}
              />
              <TextButton label={tr('Later')} onPress={next} />
            </>
          ) : sheet === 'how' ? (
            <>
              <PrimaryButton
                label={tr('Open settings')}
                onPress={() => {
                  setSheet(null);
                  void openAccessibilityWithConsent();
                }}
              />
              <TextButton label={tr('Not now')} onPress={notNow} />
            </>
          ) : (
            <>
              {/* Always in view, right above the button: no scrolling to find it (Geoff, 2026-10-13). */}
              <ConsentCheck checked={consent} onChange={setConsent} />
              <PrimaryButton
                label={consent ? tr('Continue') : tr('Tick the box first')}
                disabled={!consent}
                onPress={() => setSheet('how')}
              />
              <TextButton label={tr('Not now')} onPress={notNow} />
            </>
          )
        }
      >
        {sheet === 'backup' ? (
          <>
            <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>
              {tr('It works without it, too')}
            </Text>
            <Text style={[t.body, { color: c.textSecondary }]}>
              {perms.usageStats
                ? tr('The pause then comes a second or two later, and Site block doesn’t work. All it needs is this one: show on top of other apps.')
                : tr('The pause then comes a second or two later, and Site block doesn’t work. It starts with usage access.')}
            </Text>
            <SettingsPhone kind={perms.usageStats ? 'overlay' : 'usage'} />
          </>
        ) : sheet === 'how' ? (
          <>
            <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>{tr('This is what you tap')}</Text>
            <SettingsPhone kind="accessibility" />
            <RestrictedSettingsHelp />
          </>
        ) : (
          <>
            <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>
              {tr('How ScreenLimit knows when you open an app')}
            </Text>
            <Text style={[t.body, { color: c.textSecondary }]}>{tr("For this we use Android's Accessibility Service. Here's what that means:")}</Text>
            <AccessibilityFacts compact />
          </>
        )}
      </BottomSheet>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.base, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: MIN_TOUCH + 24, paddingVertical: space.md },
  tile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
