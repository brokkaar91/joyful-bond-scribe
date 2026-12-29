import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, NotificationsAsk, PrimaryButton, TextButton, useOnShow } from '@/components';
import { APP_NAME } from '@/config/brand';
import { protectionStatus } from '@/lib/protection';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { turnAccessibilityOn } from '@/services/accessibility';
import { allowNotifications, canAskNotifications } from '@/services/notifications';
import { usePermissions } from '@/store/permissions';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';
import { Turtle } from '@/turtle';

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

  // It was off and nothing told them: right now a message about that is worth something.
  const [offer, setOffer] = useState(false);
  useEffect(() => {
    if (fixed) void canAskNotifications().then(setOffer);
  }, [fixed]);

  return (
    <View style={styles.root}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr('Close')}
        onPress={() => router.back()}
        style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,24,42,0.55)' }]}
      />
      <View
        accessibilityViewIsModal
        style={[
          styles.sheet,
          { backgroundColor: c.sheet, borderColor: c.glassBorder, paddingBottom: insets.bottom + space.xl },
        ]}
      >
        <View style={[styles.handle, { backgroundColor: c.track }]} />

        {status === 'protected' ? (
          <>
            <Turtle pose={fixed ? 'joy' : 'guard'} height={132} move={fixed ? 'hop' : 'idle'} style={styles.him} />
            <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>
              {fixed ? tr('He’s back on guard') : tr('Your turtle is on guard')}
            </Text>
            <Text style={[t.body, { color: c.textSecondary }]}>
              {tr('He sees which app you open, and steps in right away.')}
            </Text>
            {offer ? (
              <NotificationsAsk
                title={tr('A message if this happens again?')}
                why={tr('Then you know it right away.')}
                yes={tr('Yes, please')}
                thanks={tr('Done. You hear it if your shield goes off.')}
                ask={allowNotifications}
              />
            ) : null}
            <Privacy />
            <PrimaryButton label={fixed ? tr('Back to Today') : tr('Close')} onPress={() => router.back()} />
          </>
        ) : (
          <>
            <Turtle pose="oops" height={132} move="idle" style={styles.him} />
            <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>
              {status === 'backup' ? tr('Your turtle is a bit slow today') : tr('Your turtle can’t see your apps')}
            </Text>
            <Text style={[t.body, { color: c.textSecondary }]}>
              {status === 'backup'
                ? tr('The fast detector is off, so your shield can come a second or two late. That often happens after an Android update.')
                : status === 'unavailable'
                  ? tr('This build has no app detection, so your shield cannot come up here.')
                  : tr('So they open without a shield. That often happens after an Android update, and it’s quickly fixed.')}
            </Text>
            {status !== 'unavailable' ? (
              <>
                <Step n={1} text={tr('Tap Turn back on, then {app}', { app: APP_NAME })} />
                <Step n={2} text={tr('Switch it on; you come back here by yourself')} />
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
                ) : status === 'off' ? (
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

function Step({ n, text }: { n: number; text: string }) {
  const { c, t } = useTheme();
  return (
    <View style={styles.step}>
      <View style={[styles.stepNum, { backgroundColor: c.lime, borderColor: c.ink }]}>
        <Text style={[t.button, { fontSize: 15, lineHeight: 20, color: c.textOnAccent }]}>{n}</Text>
      </View>
      <Text style={[t.body, { flex: 1, fontSize: 15, color: c.textPrimary }]}>{text}</Text>
    </View>
  );
}

function Privacy() {
  const { c, t } = useTheme();
  return (
    <View style={styles.step}>
      <Icon name="eye" size={18} color={c.textSecondary} strokeWidth={2.2} />
      <Text style={[t.caption, { flex: 1, color: c.textSecondary }]}>
        {tr('It sees which app is open. Never your messages, never what you type.')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 2,
    borderBottomWidth: 0,
    paddingHorizontal: 22,
    paddingTop: space.md,
    gap: space.base,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3 },
  him: { alignSelf: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stepNum: { width: 30, height: 30, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
