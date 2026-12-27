import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard, Icon, Reveal, StrictShield } from '@/components';
import { tr, trCount } from '@/i18n';
import { FIRST_DEAL } from '@/lib/deal';
import { formatHour } from '@/lib/format';
import { useTheme } from '@/theme';

import { WORD_COLOR } from './words';

/** How it works, in the three moments the shield comes up, each in its own color. */
export default function DealMoves({ play, app }: { play: boolean; app: string }) {
  const { c, t } = useTheme();
  const moves = [
    { tone: 'violet' as const, color: WORD_COLOR.day, sign: <Bars />, title: tr('You open {app}', { app }), text: tr('Your shield says what you have left today, and asks if you really want this.') },
    { tone: 'green' as const, color: WORD_COLOR.stretch, sign: <Bars />, title: trCount(FIRST_DEAL.stretch, 'One minute in one go', '{n} minutes in one go'), text: tr('Your shield is back. Done, or a little longer?') },
    { tone: 'blue' as const, color: WORD_COLOR.from, sign: <Icon name="moon" size={22} color="#F1EDFF" strokeWidth={2.2} />, title: tr('It is {time}', { time: formatHour(FIRST_DEAL.from ?? 22.5) }), text: tr('{app} closes until the morning. Calls and messages still come through.', { app }) },
  ];
  return (
    <View style={styles.moves}>
      {moves.map((m, i) => (
        <Reveal key={m.title} play={play} delay={i * 110} duration={350}>
          <GlassCard style={styles.move} accessible accessibilityLabel={`${m.title}. ${m.text}`}>
            <StrictShield size={58} tone={m.tone}>{m.sign}</StrictShield>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={[t.heading, { fontSize: 19, lineHeight: 24, color: m.color }]}>{m.title}</Text>
              <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textPrimary }]}>{m.text}</Text>
            </View>
          </GlassCard>
        </Reveal>
      ))}
    </View>
  );
}

function Bars() {
  return (
    <View style={{ flexDirection: 'row', gap: 5 }}>
      <View style={styles.bar} />
      <View style={styles.bar} />
    </View>
  );
}

const styles = StyleSheet.create({
  moves: { gap: 12 },
  move: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderRadius: 24 },
  bar: { width: 6, height: 19, borderRadius: 3, backgroundColor: '#F1EDFF' },
});
