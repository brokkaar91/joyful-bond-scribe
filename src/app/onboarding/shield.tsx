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
  TextButton,
  useOnShow,
  type IconName,
} from '@/components';
import { APP_NAME } from '@/config/brand';
import { STEP } from '@/lib/onboardingSteps';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { openAccessibilityWithConsent } from '@/services/accessibility';
import { usePermissions } from '@/store/permissions';
import { useUsage } from '@/store/usage';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';
import { Turtle } from '@/turtle';

type Row = { key: 'usage' | 'accessibility'; icon: IconName; title: string; body: string; on: boolean };
/** why: Google's explanation and a yes. how: what to tap on Android's pages. backup: the way without the Accessibility Service. */
type Sheet = 'why' | 'how' | 'backup' | null;

/**
 * Switch the shield on: it fills with every switch. Two in the whole setup (Geoff,
 * 2026-12-24): usage access, which most people gave at the start, and the
 * Accessibility Service. With that one on Android lets the pause come up
 * without "display over other apps", so that is asked only from whoever says
 * no to it (CLAUDE.md rule 3), and notifications are asked when their time in an app is first over
 * (src/lib/askNotifications.ts). Accessibility first shows Google Play's prominent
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
      body: tr('Usage access. Android’s own count, so you see what it brings you.'),
      on: perms.usageStats,
    },
    {
      key: 'accessibility',
      icon: 'eye',
      title: tr('See which app opens'),
      body: tr('Accessibility. The name of the app in front, never what you read or type in it.'),
      on: perms.accessibility,
    },
  ];
  const allOn = rows.every((r) => r.on);
  const firstOff = rows.find((r) => !r.on);
  const backupOn = perms.usageStats && perms.overlay;
  // The widget shows the minutes of the chosen apps: without one there is nothing to show.
  const hasApps = useUsage((s) => s.apps.some((a) => a.selected));
  const next = useCallback(() => {
    setSheet(null);
    router.push(Platform.OS === 'android' && hasApps ? '/onboarding/widget' : '/onboarding/done');
  }, [hasApps]);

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
      title={allOn ? tr('His shield is full!') : tr('Fill his shield')}
      subtitle={
        allOn
          ? tr('That was all. Your turtle now steps in the moment you open one of your apps.')
          : perms.usageStats
            ? tr('One more switch, and your turtle steps in the moment you open one of your apps.')
            : tr('Two switches, and your turtle steps in the moment you open one of your apps.')
      }
      ctaLabel={firstOff ? tr('Switch on') : tr('Continue')}
      onContinue={() => (firstOff ? ask(firstOff.key) : next())}
      skipLabel={allOn ? undefined : tr('Not now')}
      onSkip={notNow}
    >
      <View style={styles.him} accessible accessibilityLabel={tr('{n} of {total} switched on', { n: rows.filter((r) => r.on).length, total: rows.length })}>
        <View style={[styles.round, { backgroundColor: c.halo }]} />
        <Turtle key={allOn ? 'full' : 'filling'} pose={allOn ? 'joy' : 'guard'} height={allOn ? 196 : 176} move={allOn ? 'hop' : 'idle'} {...(allOn ? {} : { drain: rows.filter((r) => r.on).length / rows.length })} />
      </View>

      <GlassCard padded={false} style={styles.list}>
        {rows.map((r, i) => (
          <Pressable
            key={r.key}
            accessibilityRole="button"
            accessibilityState={{ checked: r.on }}
            accessibilityLabel={`${r.title}. ${r.on ? tr('Allowed') : r.body}`}
            disabled={r.on}
            onPress={() => ask(r.key)}
            style={[styles.row, i > 0 && { borderTopWidth: 2, borderTopColor: c.hairline }]}
          >
            <View style={[styles.tile, { backgroundColor: r.on ? c.lime : c.accentTint }]}>
              <Icon name={r.on ? 'check' : r.icon} size={22} color={r.on ? c.textOnAccent : c.link} strokeWidth={r.on ? 3 : 2.2} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.heading, { color: c.textPrimary }]}>{r.title}</Text>
              <Text style={[t.caption, { fontSize: 14, lineHeight: 19, color: c.textSecondary }]}>{r.on ? tr('Allowed') : r.body}</Text>
            </View>
            {r.on ? null : <Icon name="chev" size={18} color={c.textMuted} strokeWidth={2.4} />}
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
                ? tr('Your shield then comes a second or two later, and websites can’t be closed. All it needs is this one: show on top of other apps.')
                : tr('Your shield then comes a second or two later, and websites can’t be closed. It starts with usage access.')}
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
              {tr('How {app} knows when you open an app', { app: APP_NAME })}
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
  him: { alignItems: 'center', justifyContent: 'flex-end', height: 204 },
  round: { position: 'absolute', bottom: 0, width: 190, height: 190, borderRadius: 95 },
  list: { paddingHorizontal: space.base },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: MIN_TOUCH + 24, paddingVertical: space.md },
  tile: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
