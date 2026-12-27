import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard, Icon, TextButton, type IconName } from '@/components';
import { PROEF } from '@/config/trial';
import { getSetting, setSetting } from '@/db/repositories';
import { tr } from '@/i18n';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';

/** The test app these lines are about. */
const VERSION = 19;
const KEY = 'trial.seenNew';
const HOUR = 3_600_000;

/** Only in the test app, for whoever had a version before: what is new in this one. Once. */
export default function NewHere() {
  const { c, t } = useTheme();
  const startedAt = useSettings((s) => s.startedAt);
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!PROEF) return;
    void getSetting(KEY, 0).then((seen) => {
      if (seen >= VERSION) return;
      // Just installed: everything is new, and the setup told it already.
      if (Date.now() - startedAt < HOUR) void setSetting(KEY, VERSION);
      else setShow(true);
    });
  }, [startedAt]);
  if (!show) return null;
  const news: [IconName, string][] = [
    ['clock', tr('You agree on minutes now, not on times. Only the time in the app counts: leave it, and it stands still.')],
    ['plus', tr('With the + you add a rule to your agreement, like “at most 5 times a day”. The cross takes it out again.')],
    ['lock', tr('“Used up is used up” is one of those rules now, so it is off until you add it.')],
    ['shield', tr('Closing everything for a while is now called Shield up.')],
  ];
  return (
    <GlassCard style={[styles.card, { borderColor: 'rgba(196,181,253,0.5)' }]}>
      <Text accessibilityRole="header" style={[t.heading, { color: c.textPrimary }]}>{tr('New in this version')}</Text>
      {news.map(([icon, text]) => (
        <View key={icon} style={styles.row}>
          <Icon name={icon} size={20} color="#C4B5FD" />
          <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{text}</Text>
        </View>
      ))}
      <TextButton label={tr('Got it')} onPress={() => { setShow(false); void setSetting(KEY, VERSION); }} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({ card: { gap: space.sm, borderRadius: 22 }, row: { flexDirection: 'row', gap: space.md } });
