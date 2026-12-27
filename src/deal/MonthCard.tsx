import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { ClipPath, Defs, Path, Rect } from 'react-native-svg';

import { GlassCard, Icon } from '@/components';
import { SHIELD } from '@/components/shieldShape';
import { dateLocale, tr, trCount } from '@/i18n';
import { weekdayLetter } from '@/lib/format';
import { insteadIcon, insteadWord } from '@/lib/instead';
import { monthOf, type DayMark, type MonthDay } from '@/lib/month';
import { MIN_TOUCH, space, useTheme } from '@/theme';

import { useLookBack } from './useLookBack';
import { WORD_COLOR, capital } from './words';

/** Of what they chose instead. */
const MOST_SHOWN = 4;
const DARK = '#1A1440';
const HEIGHT = 34;
const WIDTH = Math.round((HEIGHT * 272) / 326);

/** Monday first, as weekdayLetter counts them. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/**
 * The month in little shields (Geoff, 2026-12-27; src/lib/month.ts), a shield
 * per day with its date in it. No streak that can break: a day that was hard is
 * half a shield, and the next one starts full again.
 */
export default function MonthCard() {
  const { c, t } = useTheme();
  const { apps, log, usage, now, ready } = useLookBack();
  const [back, setBack] = useState(0);
  if (!ready || apps.length === 0) return null;
  const month = monthOf({ apps, log, usage, now, back });
  const before = monthOf({ apps, log, usage, now, back: 1 }).counted > 0;
  const name = capital(month.first.toLocaleDateString(dateLocale(), { month: 'long' }));
  const seen = (mark: DayMark) => month.days.some((d) => d.mark === mark);
  const title =
    month.counted === 0
      ? tr('Your first shield comes after your first full day.')
      : trCount(month.counted, 'You kept to it on {kept} of {n} day.', 'You kept to it on {kept} of {n} days.', { kept: month.kept });
  const step = (to: number, icon: 'back' | 'chev', label: string, off: boolean) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off} onPress={() => setBack(to)} style={[styles.step, { opacity: off ? 0 : 1 }]}>
      <Icon name={icon} size={20} color={c.textSecondary} />
    </Pressable>
  );
  const did = month.did;
  const total = did.reduce((sum, d) => sum + d.times, 0);
  return (
    <GlassCard style={styles.card}>
      <View>
        <View style={[styles.head, before && styles.withSteps]}>
          <Text style={[t.caption, { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '600', color: c.textSecondary }]}>{name}</Text>
          {before ? step(1, 'back', tr('The month before'), back === 1) : null}
          {before ? step(0, 'chev', tr('This month'), back === 0) : null}
        </View>
        <Text accessibilityRole="header" style={[t.heading, { fontSize: 19, lineHeight: 25, color: c.textPrimary }]}>{title}</Text>
      </View>

      <View accessible accessibilityLabel={`${name}. ${title}`} style={styles.grid}>
        {WEEK.map((d) => (
          <Text key={d} style={[t.caption, styles.cell, styles.weekday, { color: c.textMuted }]}>{weekdayLetter(d)}</Text>
        ))}
        {Array.from({ length: month.lead }, (_, i) => <View key={`lead${i}`} style={styles.cell} />)}
        {month.days.map((d) => (
          <View key={d.date} style={styles.cell}>
            <Day {...d} />
          </View>
        ))}
      </View>

      {seen('half') || seen('empty') ? (
        <View style={styles.legend}>
          {seen('half') ? <Meaning mark="half" text={tr('extra minutes, or the emergency button')} /> : null}
          {seen('empty') ? <Meaning mark="empty" text={tr('much more than agreed: your shield was off')} /> : null}
        </View>
      ) : null}
      {did.length > 0 ? (
        <View style={[styles.did, { borderTopColor: c.hairline }]}>
          <Text style={[t.bodyMedium, { fontSize: 15, lineHeight: 21, color: c.textPrimary }]}>
            {trCount(total, 'Once you chose something else:', '{n} times you chose something else:')}
          </Text>
          <View style={styles.things}>
            {did.slice(0, MOST_SHOWN).map((d) => (
              <View key={d.id} accessible accessibilityLabel={`${insteadWord(d.id)}: ${d.times}`} style={[styles.thing, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]}>
                <Icon name={insteadIcon(d.id)} size={16} color={c.accent} />
                <Text style={[t.caption, { fontSize: 14, lineHeight: 19, color: c.textPrimary }]}>{`${insteadWord(d.id)} ${d.times}×`}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </GlassCard>
  );
}

const HOW_FULL: Record<DayMark, number> = { kept: 1, half: 0.5, empty: 0 };

function Shield({ mark, height = HEIGHT, outline }: { mark: DayMark; height?: number; outline: string }) {
  const full = HOW_FULL[mark];
  return (
    <Svg width={(height * 272) / 326} height={height} viewBox="0 0 272 326" style={StyleSheet.absoluteFill}>
      <Defs>
        <ClipPath id={`day-${mark}`}>
          <Rect x={0} y={20 + 286 * (1 - full)} width={272} height={306} />
        </ClipPath>
      </Defs>
      <Path d={SHIELD} fill={WORD_COLOR.times} fillOpacity={0.08} />
      {full > 0 ? <Path d={SHIELD} fill={WORD_COLOR.times} fillOpacity={full === 1 ? 1 : 0.6} {...(full === 1 ? {} : { clipPath: `url(#day-${mark})` })} /> : null}
      <Path d={SHIELD} fill="none" stroke={outline} strokeWidth={18} strokeLinejoin="round" />
    </Svg>
  );
}

function Day({ day, mark }: MonthDay) {
  const { c, t } = useTheme();
  const number = (color: string, bold = false) => <Text style={[t.caption, { fontSize: 13, lineHeight: 17, fontWeight: bold ? '800' : '600', color }]}>{day}</Text>;
  if (mark === null || mark === 'ahead') return <View style={styles.day}>{number(c.textMuted)}</View>;
  if (mark === 'today') {
    return (
      <View style={styles.day}>
        <Shield mark="empty" outline="#FFFFFF" />
        {number('#FFFFFF', true)}
      </View>
    );
  }
  return (
    <View style={styles.day}>
      <Shield mark={mark} outline={mark === 'empty' ? c.textMuted : WORD_COLOR.times} />
      {number(mark === 'kept' ? DARK : c.textPrimary, true)}
    </View>
  );
}

function Meaning({ mark, text }: { mark: DayMark; text: string }) {
  const { c, t } = useTheme();
  return (
    <View style={styles.meaning}>
      <View style={{ width: 15, height: 18 }}>
        <Shield mark={mark} height={18} outline={mark === 'empty' ? c.textMuted : WORD_COLOR.times} />
      </View>
      <Text style={[t.caption, { flex: 1, color: c.textSecondary }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, borderRadius: 24 },
  head: { flexDirection: 'row', alignItems: 'center' },
  // The arrows are as high as a thumb; the card does not grow for it.
  withSteps: { marginTop: -14, marginBottom: -10, marginRight: -12 },
  step: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  cell: { width: `${100 / 7}%`, alignItems: 'center' },
  weekday: { textAlign: 'center', fontWeight: '600' },
  day: { width: WIDTH, height: HEIGHT, alignItems: 'center', justifyContent: 'center' },
  legend: { gap: 6 },
  did: { borderTopWidth: 1, paddingTop: space.md, gap: space.sm },
  things: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  thing: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  meaning: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
