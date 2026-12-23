import React, { useCallback, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, PrimaryButton, TextButton, useOnShow } from '@/components';
import { IPHONE } from '@/config/phone';
import { protectionStatus } from '@/lib/protection';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { turnAccessibilityOn } from '@/services/accessibility';
import { usePermissions } from '@/store/permissions';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * Is blocking working? (v2). Android can switch the app's detector off after
 * an update, or an OEM can kill it; until now that happened silently and blocks
 * just stopped. This sheet says so plainly and gets it back in one step.
 */
export default function Health() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const perms = usePermissions();
  const status = protectionStatus(perms);
  // Remember whether we opened on a problem, to celebrate the fix.
  const startedBroken = useRef(status !== 'protected');

  useOnShow(
    useCallback(() => {
      void usePermissions.getState().refresh();
    }, []),
  );

  const fixed = startedBroken.current && status === 'protected';

  return (
    <View style={styles.root}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr('Close')}
        onPress={() => router.back()}
        style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(3,5,10,0.6)' }]}
      />
      <View
        accessibilityViewIsModal
        style={[
          styles.sheet,
          { backgroundColor: c.sheet, borderColor: c.hairline, paddingBottom: insets.bottom + space.xl },
        ]}
      >
        <View style={[styles.handle, { backgroundColor: 'rgba(255,255,255,0.25)' }]} />

        {status === 'protected' ? (
          <>
            <Badge icon="check" tone="ok" />
            <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>
              {fixed ? tr('You’re protected again') : tr('You’re protected')}
            </Text>
            <Text style={[t.body, { color: c.textSecondary }]}>
              {tr('ScreenLimit notices which app you open and steps in right away.')}
            </Text>
            <Privacy />
            <PrimaryButton label={fixed ? tr('Back to Today') : tr('Close')} onPress={() => router.back()} />
          </>
        ) : (
          <>
            <Badge icon="alert" tone="warn" />
            <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>
              {status === 'backup' ? tr('ScreenLimit is a bit slower now') : tr('ScreenLimit is off')}
            </Text>
            <Text style={[t.body, { color: c.textSecondary }]}>
              {status === 'backup'
                ? tr('The fast detector is off, so a block can arrive a second or two late. It often switches off after an Android update.')
                : status === 'unavailable'
                  ? tr('This build has no app detection, so nothing can be blocked here.')
                  : tr('ScreenLimit can’t see which app is open, so blocked apps open without a pause. It often switches off after an Android update.')}
            </Text>
            {status !== 'unavailable' ? (
              <>
                <Step n={1} text={tr('Tap Turn back on, then ScreenLimit')} />
                <Step n={2} text={tr('Switch it on; ScreenLimit comes back by itself')} />
                <Privacy />
                <PrimaryButton
                  label={tr('Turn back on')}
                  onPress={() => void turnAccessibilityOn()}
                />
                {status === 'off' && perms.usageStats && !perms.overlay ? (
                  <TextButton
                    label={tr('Or allow showing on top, for the slower backup')}
                    onPress={() => void PauseLoopNative.openOverlaySettings()}
                  />
                ) : status === 'off' && !IPHONE ? (
                  <TextButton
                    label={tr('Use usage access instead (slower)')}
                    onPress={() => void PauseLoopNative.openUsageAccessSettings()}
                  />
                ) : null}
              </>
            ) : null}
            <TextButton label={tr('Later')} onPress={() => router.back()} />
          </>
        )}
      </View>
    </View>
  );
}

function Badge({ icon, tone }: { icon: 'check' | 'alert'; tone: 'ok' | 'warn' }) {
  const { c } = useTheme();
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: tone === 'ok' ? 'rgba(52,211,153,0.18)' : c.amberTint },
      ]}
    >
      <Icon name={icon} size={26} color={tone === 'ok' ? c.accent : c.amber} strokeWidth={2.2} />
    </View>
  );
}

function Step({ n, text }: { n: number; text: string }) {
  const { c, t } = useTheme();
  return (
    <View style={styles.step}>
      <View style={[styles.stepNum, { backgroundColor: c.textPrimary }]}>
        <Text style={[t.caption, { fontWeight: '700', color: c.textOnAccent }]}>{n}</Text>
      </View>
      <Text style={[t.body, { flex: 1, fontSize: 15, color: c.textPrimary }]}>{text}</Text>
    </View>
  );
}

function Privacy() {
  const { c, t } = useTheme();
  return (
    <View style={styles.step}>
      <Icon name="eye" size={16} color={c.textSecondary} />
      <Text style={[t.caption, { flex: 1, color: c.textSecondary }]}>
        {tr('It only sees which app is open. Never your messages, never what you type.')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderTopWidth: 1,
    paddingHorizontal: 22,
    paddingTop: space.md,
    gap: space.base,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3 },
  badge: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stepNum: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
