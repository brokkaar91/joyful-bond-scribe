import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard, TextButton } from '@/components';
import { PROEF } from '@/config/trial';
import { getSetting, setSetting } from '@/db/repositories';
import { tr } from '@/i18n';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { Thing, Turtle, type ThingName } from '@/turtle';

/** The test app these lines are about. */
const VERSION = 20;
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
  const news: [ThingName, string][] = [
    ['shell', tr('Walk away from an app and win shells. They bring you a higher rank, and a new shell for your turtle.')],
    ['flag', tr('Every week you race against the hare and his friends. You run by leaving your phone alone.')],
    ['deal', tr('One agreement for all your apps together. Want a separate limit for one app? Add it with the +.')],
    ['clock', tr('Your apps and your minutes came along, and your old days are under Week. The game starts today.')],
  ];
  return (
    <GlassCard style={[styles.card, { backgroundColor: c.goldTint, borderColor: c.goldBorder }]}>
      <View style={styles.head}>
        <Turtle pose="hello" height={92} move="hop" />
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>{tr('Hi! I’m your turtle')}</Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{tr('From now on I guard your apps.')}</Text>
        </View>
      </View>
      {news.map(([thing, text]) => (
        <View key={thing} style={styles.row}>
          <Thing name={thing} size={34} />
          <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textPrimary }]}>{text}</Text>
        </View>
      ))}
      <TextButton label={tr('Let’s go')} onPress={() => { setShow(false); void setSetting(KEY, VERSION); }} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, padding: space.base },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
