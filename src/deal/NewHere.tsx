import React, { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { GlassCard, TextButton } from '@/components';
import { PROEF } from '@/config/trial';
import { getSetting, setSetting } from '@/db/repositories';
import { tr } from '@/i18n';
import { useDeal } from '@/store/deal';
import { space, useTheme } from '@/theme';

/** Only in the test app, for whoever had the version before: where these agreements come from. Once. */
export default function NewHere() {
  const { c, t } = useTheme();
  // Made in the setup: then it is not new to them.
  const own = useDeal((s) => s.base !== null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (PROEF) void getSetting('trial.toldAboutDeals', false).then((told) => setShow(!told));
  }, []);
  if (!show || own) return null;
  return (
    <GlassCard style={[styles.card, { borderColor: 'rgba(196,181,253,0.5)' }]}>
      <Text style={[t.heading, { color: c.textPrimary }]}>{tr('New: one agreement per app')}</Text>
      <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
        {tr('It takes the place of all the separate limits. Yours are filled in already, close to what you had. Tap an app to read and change it.')}
      </Text>
      <TextButton label={tr('Got it')} onPress={() => { setShow(false); void setSetting('trial.toldAboutDeals', true); }} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({ card: { gap: space.sm, borderRadius: 22 } });
