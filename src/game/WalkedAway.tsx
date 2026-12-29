import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Reveal, ScreenBackground, thud } from '@/components';
import { tr } from '@/i18n';
import { useTheme } from '@/theme';
import { Thing, Turtle } from '@/turtle';

import { SHELLS } from './rules';
import { poseFor } from './words';

/** Long enough to see, short enough not to be in the way. A tap goes on at once. */
const STAYS_MS = 1500;

/** They walked away from an app: the turtle does it with them, and shells come in. */
export default function WalkedAway({ instead, earns, onDone }: { /** What they chose from their own list. */ instead: string | null; earns: boolean; onDone: () => void }) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const done = useRef(false);
  const go = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };
  useEffect(() => {
    thud(true);
    const id = setTimeout(go, STAYS_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const words: Record<string, string> = {
    study: tr('You’ve got this!'), friends: tr('Have fun!'), make: tr('I want to see it!'),
    read: tr('A real book. Respect!'), walk: tr('Take your time!'), sport: tr('Go get it!'), music: tr('Turn it up!'), call: tr('Say hi from me!'), tea: tr('Enjoy your tea!'), tidy: tr('Good going!'), sleep: tr('Sleep well!'),
  };
  return (
    <ScreenBackground>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Go on')} onPress={go} style={[styles.all, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Turtle pose={poseFor(instead)} height={230} move="hop" />
        <Reveal play delay={120}>
          <Text accessibilityLiveRegion="polite" style={[t.display, { fontSize: 36, lineHeight: 43, textAlign: 'center', color: c.textPrimary }]}>{(instead && words[instead]) || tr('Well done!')}</Text>
        </Reveal>
        {earns ? (
          <Reveal play kind="pop" delay={320} style={[styles.earned, { backgroundColor: c.goldTint, borderColor: c.goldBorder }]}>
            <Text style={[t.numeric, { fontSize: 30, lineHeight: 36, color: c.textPrimary }]}>{`+${SHELLS.walked}`}</Text>
            <Thing name="shell" size={38} />
          </Reveal>
        ) : null}
      </Pressable>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 24 },
  earned: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 24, borderWidth: 2, paddingHorizontal: 20, paddingVertical: 6 },
});
