import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassCard, Icon } from '@/components';
import { dateLocale, tr, trCount } from '@/i18n';
import { weekdayLetter } from '@/lib/format';
import { insteadIcon, insteadWord } from '@/lib/instead';
import { monthOf, type DayMark, type MonthDay } from '@/lib/month';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { Thing, useSkin } from '@/turtle';

import { useLookBack } from './useLookBack';
import { capital } from './words';

/** Of what they chose instead. */
const MOST_SHOWN = 4;
const SIZE = 38;

/** Monday first, as weekdayLetter counts them. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/**
 * The month in little shields (Geoff, 2026-12-27; src/lib/month.ts), a shield per
 * day. A day that was hard is half a shield, and the next one starts full again.
 */
export default function MonthCard() {
  const { c, t } = useTheme();
  const { pact, log, usage, settled, now, ready } = useLookBack();
  const [back, setBack] = useState(0);
  if (!ready || !pact) return null;
  const month = monthOf({ pact, log, usage, settled, now, back });
  const before = monthOf({ pact, log, usage, settled, now, back: 1 }).counted > 0;
  const name = capital(month.first.toLocaleDateString(dateLocale(), { month: 'long' }));
  const seen = (mark: DayMark) => month.days.some((d) => d.mark === mark);
  const title =
    month.counted === 0
      ? tr('Your first shield comes tomorrow.')
      : trCount(month.counted, 'You kept to it on {kept} of {n} day.', 'You kept to it on {kept} of {n} days.', { kept: month.kept });
  const step = (to: number, icon: 'back' | 'chev', label: string, off: boolean) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off} onPress={() => setBack(to)} style={[styles.step, { opacity: off ? 0 : 1 }]}>
      <Icon name={icon} size={20} color={c.textSecondary} strokeWidth={2.6} />
    </Pressable>
  );
  const { did } = month;
  const total = did.reduce((sum, d) => sum + d.times, 0);
  return (
    <GlassCard style={{ gap: space.md }}>
      <View>
        <View style={[styles.head, before && styles.withSteps]}>
          <Text style={[t.bodyMedium, { flex: 1, fontSize: 15, lineHeight: 20, color: c.textSecondary }]}>{name}</Text>
          {before ? step(1, 'back', tr('The month before'), back === 1) : null}
          {before ? step(0, 'chev', tr('This month'), back === 0) : null}
        </View>
        <Text accessibilityRole="header" style={[t.heading, { fontSize: 19, lineHeight: 25, color: c.textPrimary }]}>{title}</Text>
      </View>

      <View accessible accessibilityLabel={`${name}. ${title}`} style={styles.grid}>
        {WEEK.map((d) => <Text key={d} style={[t.caption, styles.cell, { textAlign: 'center', color: c.textMuted }]}>{weekdayLetter(d)}</Text>)}
        {Array.from({ length: month.lead }, (_, i) => <View key={`lead${i}`} style={styles.cell} />)}
        {month.days.map((d) => <View key={d.date} style={styles.cell}><Day {...d} /></View>)}
      </View>

      {seen('half') || seen('empty') ? (
        <View style={{ gap: 6 }}>
          {seen('half') ? <Meaning mark="half" text={tr('extra minutes, or the emergency button')} /> : null}
          {seen('empty') ? <Meaning mark="empty" text={tr('much more than agreed: your shield was off')} /> : null}
        </View>
      ) : null}
      {did.length > 0 ? (
        <View style={[styles.did, { borderTopColor: c.hairline }]}>
          <Text style={[t.bodyMedium, { fontSize: 15, lineHeight: 21, color: c.textPrimary }]}>{trCount(total, 'Once you chose something else:', '{n} times you chose something else:')}</Text>
          <View style={styles.things}>
            {did.slice(0, MOST_SHOWN).map((d) => (
              <View key={d.id} accessible accessibilityLabel={`${insteadWord(d.id)}: ${d.times}`} style={[styles.thing, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]}>
                <Icon name={insteadIcon(d.id)} size={16} color={c.link} strokeWidth={2.4} />
                <Text style={[t.caption, { fontSize: 14, lineHeight: 19, color: c.textPrimary }]}>{`${insteadWord(d.id)} ${d.times}×`}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </GlassCard>
  );
}

/** A full one, one filled halfway, or an empty one. */
function Shield({ mark, size = SIZE }: { mark: DayMark; size?: number }) {
  const skin = useSkin();
  if (mark === 'kept') return <Thing name="shield" size={size} skin={skin} />;
  return (
    <View style={{ width: size, height: size }}>
      <Thing name="shieldOff" size={size} style={{ opacity: 0.6 }} />
      {mark === 'half' ? (
        <View style={[styles.half, { width: size, height: size / 2 }]}>
          <Thing name="shield" size={size} skin={skin} style={{ position: 'absolute', bottom: 0 }} />
        </View>
      ) : null}
    </View>
  );
}

function Day({ day, mark }: MonthDay) {
  const { c, t } = useTheme();
  if (mark === 'kept' || mark === 'half' || mark === 'empty') return <Shield mark={mark} />;
  return (
    <View style={[styles.day, mark === 'today' && { borderWidth: 2.5, borderColor: c.accent, borderRadius: 13, backgroundColor: c.accentTint }]}>
      <Text allowFontScaling={false} style={[mark === 'today' ? t.button : t.caption, { fontSize: 14, lineHeight: 19, color: mark === 'today' ? c.textPrimary : c.textMuted }]}>{day}</Text>
    </View>
  );
}

function Meaning({ mark, text }: { mark: DayMark; text: string }) {
  const { c, t } = useTheme();
  return (
    <View style={styles.meaning}>
      <Shield mark={mark} size={22} />
      <Text style={[t.caption, { flex: 1, color: c.textSecondary }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  // The arrows are as high as a thumb; the card does not grow for it.
  withSteps: { marginTop: -14, marginBottom: -10, marginRight: -12 },
  step: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  cell: { width: `${100 / 7}%`, alignItems: 'center' },
  day: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  half: { position: 'absolute', bottom: 0, overflow: 'hidden' },
  did: { borderTopWidth: 2, paddingTop: space.md, gap: space.sm },
  things: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  thing: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 2, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 },
  meaning: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
