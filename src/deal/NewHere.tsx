import React, { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { GlassCard, TextButton } from '@/components';
import { PROEF } from '@/config/trial';
import { getSetting, setSetting } from '@/db/repositories';
import { tr } from '@/i18n';
import { space, useTheme } from '@/theme';

/** Only in the test app, for whoever had a version before: what is new in this one. Once. */
export default function NewHere() {
  const { c, t } = useTheme();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (PROEF) void getSetting('trial.newInThis', false).then(setShow);
  }, []);
  if (!show) return null;
  return (
    <GlassCard style={[styles.card, { borderColor: 'rgba(196,181,253,0.5)' }]}>
      <Text style={[t.heading, { color: c.textPrimary }]}>{tr('New: everything in one version')}</Text>
      <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
        {tr('Your agreement per app is the core. Set times are back, a look of less than a minute is free, and you get a message a minute before your shield is back.')}
      </Text>
      <TextButton label={tr('Got it')} onPress={() => { setShow(false); void setSetting('trial.newInThis', false); }} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({ card: { gap: space.sm, borderRadius: 22 } });
