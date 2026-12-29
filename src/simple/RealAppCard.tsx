import React, { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { GlassButton, GlassCard, TextButton } from '@/components';
import { PROEF, REAL_PACKAGE } from '@/config/trial';
import { getSetting, setSetting } from '@/db/repositories';
import { tr } from '@/i18n';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { space, useTheme } from '@/theme';

/** Only in the test app: with the real ScreenLimit on this phone too, every app would get two pauses. */
export default function RealAppCard() {
  const { c, t } = useTheme();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!PROEF) return;
    void Promise.all([getSetting('trial.toldAboutReal', false), PauseLoopNative.getInstalledApps()])
      .then(([told, list]) => setShow(!told && list.some((a) => a.packageName === REAL_PACKAGE)))
      .catch(() => undefined);
  }, []);
  if (!show) return null;
  return (
    <GlassCard style={[styles.card, { backgroundColor: c.amberTint, borderColor: c.amberBorder }]}>
      <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Put the real ScreenLimit to rest')}</Text>
      <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
        {tr('It is on this phone too, so you would get two shields. Tap the button, then “Force stop”. Nothing is deleted.')}
      </Text>
      <GlassButton label={tr('Open ScreenLimit’s page')} onPress={() => void PauseLoopNative.openAppInfo(REAL_PACKAGE)} />
      <TextButton label={tr('Done')} onPress={() => { setShow(false); void setSetting('trial.toldAboutReal', true); }} />
    </GlassCard>
  );
}
const styles = StyleSheet.create({ card: { gap: space.md, borderRadius: 22 } });
