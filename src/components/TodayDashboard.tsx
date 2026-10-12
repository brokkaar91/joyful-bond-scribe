import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Polyline, Stop } from 'react-native-svg';

import { FEATURES } from '@/config/features';
import type { EverydayThing } from '@/lib/everyday';
import { formatDecimal, formatDuration, weekdayLetter } from '@/lib/format';
import { metersLabel } from '@/lib/doomscroll';
import { distanceStory } from '@/lib/scrollStory';
import type { Period, WeekBar, WhereItWent } from '@/lib/todayDashboard';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import AppIcon from './AppIcon';
import GlassCard from './GlassCard';
import Icon from './Icon';
import { ProgressRing } from './Primitives';

/** One colour per app, in the order of the list. */
const APP_COLORS = ['#A78BFA', '#38BDF8', '#34D399', '#F3B37A'];
const MINT = '#34D399';

export type TodayDashboardProps = {
  period: Period;
  onPeriod: (p: Period) => void;
  where: WhereItWent;
  label: (pkg: string) => string;
  /** Today's answered pauses per app (dots: green = let go). */
  pauses: Record<string, { pauses: number; letGo: number }>;
  insight: string | null;
  onSeeAll: () => void;
  minutesToday: number;
  opens: number;
  opensYesterday: number | null;
  letGo: number;
  pausesTotal: number;
  thoughtFirst: number;
  /** Meters scrolled today in the chosen apps; null when the phone cannot measure it. */
  meters: number | null;
  week: WeekBar[];
  things: EverydayThing[];
};

export type TimeBackHeroProps = {
  minutesToday: number;
  wonBackWeek: number | null;
  wonBackSeries: number[];
  wonBackLine: string | null;
  /** The time back a week the app timers aim for (GM1), when set. */
  wonBackGoal?: number | null;
  /** The one action under the number: start Focus. */
  children?: React.ReactNode;
};

/**
 * The one number on Today (v1, docs/DECISIONS.md, 2026-10-11): time won back
 * this week, or today's time while there is no "before" yet, with the one
 * action under it.
 */
export function TimeBackHero(p: TimeBackHeroProps) {
  const { c, t } = useTheme();
  return (
    <GlassCard style={[styles.tile, styles.hero, { borderColor: c.accentBorder, backgroundColor: 'rgba(52,211,153,0.08)' }]}>
      {p.wonBackWeek !== null ? (
        <>
          <HeroLabel text={tr('Time back this week')} />
          <View style={styles.heroRow}>
            <Text style={[t.numeric, styles.heroNumber, { color: '#6EE7B7' }]}>{formatDuration(p.wonBackWeek)}</Text>
            {p.wonBackSeries.length > 1 ? <Sparkline values={p.wonBackSeries} color={MINT} width={120} height={44} fill /> : null}
          </View>
          {p.wonBackGoal ? (
            <Text style={[t.caption, { fontSize: 13, fontWeight: '700', color: '#6EE7B7' }]}>
              {tr('Goal: {goal} a week', { goal: formatDuration(p.wonBackGoal) })}
            </Text>
          ) : null}
          {p.wonBackLine ? <Text style={[t.caption, { fontSize: 13, color: c.textSecondary }]}>{p.wonBackLine}</Text> : null}
        </>
      ) : (
        <>
          <HeroLabel text={tr('Today in your apps')} />
          <Text style={[t.numeric, styles.heroNumber, { color: c.textPrimary }]}>{formatDuration(p.minutesToday)}</Text>
          <Text style={[t.caption, { fontSize: 13, color: c.textSecondary }]}>
            {tr('Time back shows up here after your first full day.')}
          </Text>
        </>
      )}
      {p.children ? <View style={styles.heroAction}>{p.children}</View> : null}
    </GlassCard>
  );
}

function HeroLabel({ text }: { text: string }) {
  const { c, t } = useTheme();
  return (
    <Text accessibilityRole="header" style={[t.label, { fontSize: 11, color: c.textSecondary }]}>
      {text.toUpperCase()}
    </Text>
  );
}

/**
 * The day as tiles (Geoff, 2026-09-29: design K1a; on Insights since v1):
 * where the time went — per app, against the user's own usual, for today, the
 * week or the month — and small tiles for opened, let go, thought first, the
 * scroll meter, the week and today's time in everyday things. Figures come
 * from src/lib/todayDashboard.ts; this only draws them.
 */
export default function TodayDashboard(p: TodayDashboardProps) {
  const { c, t } = useTheme();

  return (
    <View style={styles.grid}>
      {/* Where the time went. */}
      <Tile wide>
        <View style={styles.between}>
          <Label text={tr('Where your time went')} />
          <PeriodToggle value={p.period} onChange={p.onPeriod} />
        </View>
        <View style={styles.totalRow}>
          <Text style={[t.numeric, { fontSize: 30, lineHeight: 34, color: c.textPrimary }]}>{formatDuration(p.where.total)}</Text>
          {p.where.deltaPct !== null ? (
            <Text style={[t.caption, { fontSize: 13, fontWeight: '700', color: p.where.deltaPct <= 0 ? '#6EE7B7' : c.amber }]}>
              {p.where.deltaPct <= 0
                ? tr('▼ {pct}% against your usual by now', { pct: Math.abs(p.where.deltaPct) })
                : tr('▲ {pct}% against your usual by now', { pct: p.where.deltaPct })}
            </Text>
          ) : null}
        </View>

        {p.where.rows.length === 0 ? (
          <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>{tr('Hardly any time in your apps yet.')}</Text>
        ) : (
          <>
            <View style={styles.stack} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {p.where.rows.map((r, i) => (
                <View key={r.packageName} style={{ flex: Math.max(0.02, r.share), height: 12, backgroundColor: APP_COLORS[i % APP_COLORS.length] }} />
              ))}
              {p.where.appCount > p.where.rows.length ? <View style={{ flex: 0.04, height: 12, backgroundColor: 'rgba(255,255,255,0.18)' }} /> : null}
            </View>
            {p.where.rows.map((r, i) => {
              const color = APP_COLORS[i % APP_COLORS.length]!;
              const name = p.label(r.packageName);
              const counts = p.pauses[r.packageName];
              return (
                <View
                  key={r.packageName}
                  accessible
                  accessibilityLabel={tr('{app}: {time}', { app: name, time: formatDuration(r.minutes) })}
                  style={[styles.appRow, { borderTopColor: c.hairline }]}
                >
                  <AppIcon packageName={r.packageName} label={name} size={36} />
                  <View style={styles.appMid}>
                    <View style={styles.nameRow}>
                      <Text numberOfLines={1} style={[t.heading, { flexShrink: 1, fontSize: 15, color: c.textPrimary }]}>
                        {name}
                      </Text>
                      {r.deltaPct !== null ? <DeltaChip pct={r.deltaPct} /> : null}
                    </View>
                    {p.period === 'day' && counts && counts.pauses > 0 ? (
                      <View style={styles.dots}>
                        {Array.from({ length: Math.min(8, counts.pauses) }, (_, k) => (
                          <View key={k} style={[styles.dot, { backgroundColor: k < counts.letGo ? MINT : 'rgba(255,255,255,0.25)' }]} />
                        ))}
                        <Text style={[t.caption, { fontSize: 11, color: c.textMuted, marginLeft: 4 }]}>
                          {tr('{n}× · {m} let go', { n: counts.pauses, m: counts.letGo })}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.appRight}>
                    <Text style={[t.numeric, { fontSize: 18, lineHeight: 22, color: c.textPrimary }]}>{formatDuration(r.minutes)}</Text>
                    {r.trend.some((v) => v > 0) ? <Sparkline values={r.trend} color={color} width={60} height={20} /> : null}
                  </View>
                </View>
              );
            })}
          </>
        )}

        {p.insight ? (
          <View style={[styles.insight, { backgroundColor: c.violetTint }]}>
            <Icon name="bulb" size={18} color={c.violetText} />
            <Text style={[t.caption, { flex: 1, fontSize: 13, lineHeight: 18, color: c.textSecondary }]}>{p.insight}</Text>
          </View>
        ) : null}
        {p.where.appCount > p.where.rows.length ? (
          <Pressable accessibilityRole="link" onPress={p.onSeeAll} style={styles.seeAll}>
            <Text style={[t.button, { fontSize: 14, color: c.link }]}>{tr('See all {n} apps', { n: p.where.appCount })}</Text>
          </Pressable>
        ) : null}
      </Tile>

      <Tile>
        <Label text={tr('Opened')} />
        <Text style={[t.numeric, styles.small, { color: c.textPrimary }]}>{`${p.opens}×`}</Text>
        {p.opensYesterday !== null ? (
          <Text style={[t.caption, { fontSize: 12, fontWeight: '700', color: p.opens <= p.opensYesterday ? '#6EE7B7' : c.textSecondary }]}>
            {p.opens <= p.opensYesterday
              ? tr('▼ {n} fewer than yesterday', { n: p.opensYesterday - p.opens })
              : tr('{n} more than yesterday', { n: p.opens - p.opensYesterday })}
          </Text>
        ) : null}
      </Tile>

      <Tile>
        <Label text={tr('Let go')} />
        <View style={styles.ringRow}>
          <ProgressRing size={46} stroke={6} progress={p.pausesTotal > 0 ? p.letGo / p.pausesTotal : 0} color={MINT} id="letgo">
            <View />
          </ProgressRing>
          <Text style={[t.numeric, { fontSize: 22, lineHeight: 26, color: c.textPrimary }]}>{`${p.letGo}/${p.pausesTotal}`}</Text>
        </View>
        <Text style={[t.caption, { fontSize: 12, color: c.textSecondary }]}>{tr('pauses today')}</Text>
      </Tile>

      {FEATURES.ai ? (
        <Tile>
          <Label text={tr('Thought first')} />
          <Text style={[t.numeric, styles.small, { color: c.textPrimary }]}>{`${p.thoughtFirst}×`}</Text>
          <Text style={[t.caption, { fontSize: 12, color: c.textSecondary }]}>{tr('before AI')}</Text>
        </Tile>
      ) : null}

      <Tile>
        <Label text={tr('Scroll meter')} />
        <Text style={[t.numeric, styles.small, { color: c.textPrimary }]}>{p.meters !== null ? metersLabel(p.meters, formatDecimal) : '—'}</Text>
        <Text style={[t.caption, { fontSize: 12, color: c.textSecondary }]}>
          {p.meters === null ? tr('not measured on this phone') : distanceStory(p.meters)?.phrase ?? tr('your thumb today')}
        </Text>
      </Tile>

      {p.week.length > 0 ? (
        <Tile wide>
          <View style={styles.between}>
            <Label text={tr('Your week')} />
            {p.week.some((d) => d.before > 0) ? (
              <Text style={[t.caption, { fontSize: 11, color: c.textMuted }]}>{tr('grey = before ScreenLimit')}</Text>
            ) : null}
          </View>
          <WeekChart days={p.week} />
        </Tile>
      ) : null}

      {p.things.length > 0 ? (
        <Tile wide>
          <Label text={tr('{time} is also', { time: formatDuration(p.minutesToday) })} />
          <View style={styles.things}>
            {p.things.map((thing) => (
              <View key={thing.id} accessible accessibilityLabel={`${thing.title}, ${thing.detail}`} style={[styles.thing, { backgroundColor: c.violetTint }]}>
                <Icon name={thing.icon} size={18} color={c.violetText} />
                <Text style={[t.heading, { fontSize: 13, lineHeight: 17, color: c.textPrimary }]}>{thing.title}</Text>
              </View>
            ))}
          </View>
        </Tile>
      ) : null}
    </View>
  );

  function Label({ text }: { text: string }) {
    return (
      <Text accessibilityRole="header" style={[t.label, { fontSize: 11, color: c.textSecondary }]}>
        {text.toUpperCase()}
      </Text>
    );
  }
}

function Tile({ wide = false, children }: { wide?: boolean; children: React.ReactNode }) {
  return <GlassCard style={[styles.tile, wide ? styles.wide : styles.half]}>{children}</GlassCard>;
}

function DeltaChip({ pct }: { pct: number }) {
  const { c, t } = useTheme();
  const good = pct <= 0;
  return (
    <View style={[styles.chip, { backgroundColor: good ? 'rgba(52,211,153,0.14)' : c.amberTint }]}>
      <Text style={[t.caption, { fontSize: 11, fontWeight: '800', color: good ? '#6EE7B7' : c.amber }]}>
        {good ? `▼ ${Math.abs(pct)}%` : `▲ ${pct}%`}
      </Text>
    </View>
  );
}

function PeriodToggle({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const { c, t } = useTheme();
  const options: { id: Period; label: string }[] = [
    { id: 'day', label: tr('Today') },
    { id: 'week', label: tr('Week') },
    { id: 'month', label: tr('Month') },
  ];
  return (
    <View accessibilityRole="radiogroup" style={[styles.toggle, { backgroundColor: 'rgba(255,255,255,0.07)' }]}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.id)}
            // 30 dp tall; above and below it reaches 48 dp without overlapping its neighbours.
            hitSlop={{ top: 9, bottom: 9, left: 2, right: 2 }}
            style={[styles.toggleItem, { backgroundColor: on ? c.textPrimary : 'transparent' }]}
          >
            <Text style={[t.caption, { fontSize: 12, fontWeight: '700', color: on ? c.textOnAccent : c.textSecondary }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Sparkline({ values, color, width, height, fill = false }: { values: number[]; color: string; width: number; height: number; fill?: boolean }) {
  const max = Math.max(...values, 1);
  const step = width / Math.max(1, values.length - 1);
  const pts = values.map((v, i) => [i * step, height - (v / max) * (height - 4) - 2] as const);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `M0,${height} ` + pts.map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`).join(' ') + ` L${width},${height} Z`;
  const gid = `spark${color.slice(1)}${width}`;
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {fill ? (
        <>
          <Defs>
            <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.45} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={area} fill={`url(#${gid})`} />
        </>
      ) : null}
      <Polyline points={line} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function WeekChart({ days }: { days: WeekBar[] }) {
  const { c, t } = useTheme();
  const max = Math.max(1, ...days.map((d) => Math.max(d.minutes, d.before)));
  return (
    <View style={styles.week}>
      {days.map((d) => {
        const [y, m, dd] = d.key.split('-').map(Number);
        const weekday = new Date(y!, m! - 1, dd!).getDay();
        return (
          <View
            key={d.key}
            accessible
            accessibilityLabel={tr('{day}: {time}', { day: weekdayLetter(weekday), time: formatDuration(d.minutes) })}
            style={styles.weekCol}
          >
            <View style={styles.weekBars}>
              {d.before > 0 ? <View style={[styles.bar, { height: `${(d.before / max) * 100}%`, backgroundColor: 'rgba(255,255,255,0.16)' }]} /> : null}
              <View style={[styles.bar, { height: `${Math.max(2, (d.minutes / max) * 100)}%`, backgroundColor: d.under ? MINT : c.amber }]} />
            </View>
            <Text style={[t.caption, { fontSize: 11, color: c.textMuted }]}>{weekdayLetter(weekday)}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { gap: 8, borderRadius: 22, padding: space.base },
  wide: { width: '100%' },
  half: { flexGrow: 1, flexBasis: '45%' },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.sm },
  heroNumber: { fontSize: 46, lineHeight: 50 },
  hero: { borderRadius: 28, padding: space.lg },
  heroAction: { gap: space.sm, marginTop: space.sm },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, flexWrap: 'wrap' },
  stack: { flexDirection: 'row', gap: 2, borderRadius: 6, overflow: 'hidden' },
  appRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10, borderTopWidth: 1, minHeight: MIN_TOUCH },
  appMid: { flex: 1, gap: 5 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  appRight: { alignItems: 'flex-end', gap: 2 },
  chip: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  insight: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14 },
  seeAll: { minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  toggle: { flexDirection: 'row', padding: 3, borderRadius: 12, gap: 2 },
  toggleItem: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  small: { fontSize: 26, lineHeight: 30 },
  ringRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  week: { flexDirection: 'row', gap: 4 },
  weekCol: { flex: 1, alignItems: 'center', gap: 4 },
  weekBars: { height: 70, width: '100%', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 2 },
  bar: { width: 7, borderRadius: 3 },
  things: { flexDirection: 'row', gap: 8 },
  thing: { flex: 1, gap: 6, padding: 10, borderRadius: 16 },
});
