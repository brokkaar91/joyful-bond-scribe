import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { useMotionOn } from '@/components/Motion';
import { SHELLS } from '@/game/rules';
import { tr } from '@/i18n';
import { space, useTheme } from '@/theme';
import { toneOf, type Tone } from '@/theme/colors';
import { Thing, Turtle, type Move, type Pose, type ThingName } from '@/turtle';

type Moment = { pose: Pose; move: Move; tone: Tone; title: string; text: string; thing?: ThingName; high?: number };

/** What happens, in four pictures: he stops you, you win by leaving, he goes into his shell, and you race. */
const moments = (app: string): Moment[] => [
  { pose: 'breathe', move: 'breathe', tone: 'mint', title: tr('You open {app}', { app }), text: tr('Your turtle steps in front of it, and you take a breath together.') },
  { pose: 'joy', move: 'hop', tone: 'lime', title: tr('You do something else'), text: tr('That wins you {n} shells. The app stays closed.', { n: SHELLS.walked }), thing: 'shell' },
  { pose: 'hidden', move: 'idle', tone: 'gold', title: tr('Your time is used up'), text: tr('He goes into his shell, and your apps close. Tomorrow you start fresh.'), high: 58 },
  { pose: 'run', move: 'run', tone: 'sky', title: tr('Every week there’s a race'), text: tr('The more you leave your phone alone, the faster he runs. Well, for a turtle.') },
];

/** `play`: they come up one after another, in the setup. */
export default function HowItGoes({ app, play = false }: { app: string; play?: boolean }) {
  const { c, t } = useTheme();
  const motion = useMotionOn();
  return (
    <View style={styles.list}>
      {moments(app).map(({ pose, move, tone, title, text, thing, high = 78 }, i) => {
        const look = toneOf(c, tone);
        return (
          <Animated.View key={pose} {...(play && motion ? { entering: FadeInDown.delay(150 + i * 420).duration(420) } : {})} style={[styles.row, { backgroundColor: look.tint, borderColor: look.border }]}>
            <View style={styles.art}>
              <Turtle pose={pose} height={high} move={move} delay={play ? 300 + i * 420 : 0} />
              {thing ? <Thing name={thing} size={26} style={styles.thing} /> : null}
            </View>
            <View style={{ flex: 1, gap: 1 }}>
              <Text style={[t.heading, { fontSize: 18, lineHeight: 23, color: c.textPrimary }]}>{title}</Text>
              <Text style={[t.body, { fontSize: 15, lineHeight: 20, color: c.textSecondary }]}>{text}</Text>
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: 24, borderWidth: 2, paddingRight: space.base, minHeight: 100 },
  art: { width: 104, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  thing: { position: 'absolute', right: 2, top: 10 },
});
