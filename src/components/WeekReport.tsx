import React, { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { appName } from '@/lib/appName';
import { formatHour, numberSize } from '@/lib/format';
import { durationLabel as formatDuration } from '@/lib/slider';
import { formatWeekRange } from '@/lib/week';
import { keyStart, type WeekStory } from '@/lib/weekStory';
import { formatYears } from '@/lib/years';
import { space, useTheme } from '@/theme';
import { day as DAY, toneOf, type Tone } from '@/theme/colors';
import { Turtle } from '@/turtle';
import { tr, trCount } from '@/i18n';

import { Bar } from './Play';
import { ShareFooter, ShareHeader } from './WeekStorySlides';

/**
 * The week report on one screen (Geoff, 2026-12-07: WR2A). Tiles with small
 * charts, each shown only when the phone measured enough for it. The share
 * image (WeekReportCard) carries totals only, never which apps.
 */

const APP_COLORS = ['#13A894', '#3FA7E8', '#F2A81D', '#EF6A76'];
const OTHER_COLOR = '#9DB3BC';
const MAX_WEEKS = 6;

function signed(min: number): string {
  return `${min > 0 ? '+' : '−'}${formatDuration(Math.abs(min))}`;
}

/** The facts both the screen and the share image draw from, decided once. */
function facts(story: WeekStory) {
  const weeks = story.weeks.slice(-MAX_WEEKS);
  const hourTotal = story.hours.reduce((a, b) => a + b, 0);
  const peak = hourTotal >= 30 ? story.hours.indexOf(Math.max(...story.hours)) : null;
  return {
    won: story.before > 0 && story.wonBack > 0,
    weeks: weeks.length >= 2 ? weeks : null,
    letGo: story.wins.pauses > 0 ? Math.round((story.wins.letGo / story.wins.pauses) * 100) : null,
    spare: story.agreed && { left: Math.max(0, story.agreed.of - story.agreed.used), of: story.agreed.of },
    peak,
    years: story.years && story.years.back >= 0.1 ? story.years.back : null,
    autopilot: story.autopilot.quick > 0 ? Math.round(story.autopilot.share * 100) : null,
  };
}

/** A line through the weekly averages, lowest last when things go well. */
function TrendLine({ values, height, color, dot }: { values: number[]; height: number; color: string; dot: string }) {
  const [width, setWidth] = useState(0);
  const pad = 8;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = Math.max(1, max - min);
  const x = (i: number) => pad + (i * (width - pad * 2)) / Math.max(1, values.length - 1);
  const y = (v: number) => pad + ((max - v) / span) * (height - pad * 2);
  const points = values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  return (
    <View style={{ height }} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Polyline points={points} fill="none" stroke={color} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
          <Circle cx={x(0)} cy={y(values[0]!)} r={5} fill={dot} />
          <Circle cx={x(values.length - 1)} cy={y(values[values.length - 1]!)} r={7} fill={color} />
        </Svg>
      ) : null}
    </View>
  );
}

/** Seven bars, the best day in lime, with "before" as a dashed line when it is known. */
function DayBars({ story, height, bar, best, line }: { story: WeekStory; height: number; bar: string; best: string; line: string }) {
  const top = Math.max(story.before, ...story.days.map((d) => d.total), 1);
  return (
    <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap: 5 }}>
      {story.before > 0 ? (
        <View style={[styles.beforeLine, { bottom: (story.before / top) * height, borderColor: line }]} />
      ) : null}
      {story.days.map((d, i) => (
        <View
          key={d.key}
          style={{ flex: 1, height: Math.max(6, (d.total / top) * height), borderRadius: 6, backgroundColor: i === story.best ? best : bar }}
        />
      ))}
    </View>
  );
}

function Tile({ children, wide, tone, label }: { children: React.ReactNode; wide?: boolean; tone?: Tone; label?: string }) {
  const { c } = useTheme();
  const look = tone && toneOf(c, tone);
  return (
    <View accessible={!!label} accessibilityLabel={label} style={[styles.tile, wide ? styles.wide : styles.half, { backgroundColor: look?.tint ?? c.glass, borderColor: look?.border ?? c.glassBorder }]}>
      {children}
    </View>
  );
}

/**
 * The screen's tiles. `labels` are the apps' names as the user knows them.
 * `teaser` (free users): only the headline and your top app; the rest is Premium.
 */
export function WeekReportTiles({ story, labels, teaser = false }: { story: WeekStory; labels: Record<string, string>; teaser?: boolean }) {
  const { c, t } = useTheme();
  const f = facts(story);
  const apps = teaser ? story.apps.filter((a) => !a.other).slice(0, 1) : story.apps;
  const totalApps = story.apps.reduce((a, x) => a + x.minutes, 0);
  const compareApps = story.comparable;
  const nameOf = (a: WeekStory['apps'][number]) => (a.other ? tr('Other apps') : appName(a.pkg, labels[a.pkg], a.label));

  // Half-width tiles; an odd one out at the end takes the whole row.
  const small: ((wide: boolean) => React.ReactNode)[] = [];
  if (story.opens.now > 0) {
    const delta = story.opens.previous !== null ? story.opens.now - story.opens.previous : null;
    small.push((wide) => (
      <Tile key="opens" wide={wide} label={tr('{n} opens a day', { n: story.opens.now })}>
        <Text style={[t.bodyMedium, styles.tileLabel, { color: c.textSecondary }]}>{tr('Opens a day')}</Text>
        <View style={styles.spread}>
          <Text style={[t.numeric, styles.num, { color: c.textPrimary }]}>
            {story.opens.now}
            {delta !== null && delta !== 0 ? (
              <Text style={{ fontSize: 13, color: delta < 0 ? c.link : c.amber }}>{`  ${delta < 0 ? '↓' : '↑'}${Math.abs(delta)}`}</Text>
            ) : null}
          </Text>
          {f.autopilot !== null ? (
            <Svg width={32} height={32} viewBox="0 0 36 36">
              <Circle cx={18} cy={18} r={14} fill="none" stroke={c.track} strokeWidth={6} />
              <Circle cx={18} cy={18} r={14} fill="none" stroke={c.bar} strokeWidth={6} strokeDasharray={`${(f.autopilot / 100) * 88} 88`} transform="rotate(-90 18 18)" />
            </Svg>
          ) : null}
        </View>
        {f.autopilot !== null ? (
          <Text style={[t.caption, styles.note, { color: c.textSecondary }]}>
            {tr('{pct}% put away within a minute', { pct: f.autopilot })}
          </Text>
        ) : null}
      </Tile>
    ));
  }
  const letGo = f.letGo;
  if (letGo !== null) {
    small.push((wide) => (
      <Tile key="pauses" wide={wide} label={tr('{pct}% of the times your shield came up, you left the app closed', { pct: letGo })}>
        <Text style={[t.bodyMedium, styles.tileLabel, { color: c.textSecondary }]}>{tr('At your shield')}</Text>
        <Text style={[t.numeric, styles.num, { color: c.textPrimary }]}>
          {letGo}%
        </Text>
        <Bar share={letGo / 100} height={11} />
        <Text style={[t.caption, styles.note, { color: c.textSecondary }]}>
          {tr('{letGo} of {pauses} not opened', { letGo: story.wins.letGo, pauses: story.wins.pauses })}
        </Text>
      </Tile>
    ));
  }
  const peak = f.peak;
  if (peak !== null) {
    const top = Math.max(...story.hours, 1);
    small.push((wide) => (
      <Tile key="day" wide={wide} label={tr('Hardest hour: {hour}', { hour: formatHour(peak) })}>
        <Text style={[t.bodyMedium, styles.tileLabel, { color: c.textSecondary }]}>{tr('Your day')}</Text>
        <View style={styles.hours}>
          {story.hours.map((m, h) => (
            <View key={h} style={{ flex: 1, height: Math.max(2, (m / top) * 34), borderRadius: 2.5, backgroundColor: h === peak ? c.coral : c.track }} />
          ))}
        </View>
        <Text style={[t.caption, styles.note, { color: c.textSecondary }]}>
          {tr('Hardest hour')} <Text style={{ color: c.coralText }}>{formatHour(peak)}</Text>
        </Text>
      </Tile>
    ));
  }
  const spare = f.spare;
  if (spare) {
    small.push((wide) => (
      <Tile key="spare" wide={wide} label={tr('{time} left over of the {of} you agreed on', { time: formatDuration(spare.left), of: formatDuration(spare.of) })}>
        <Text style={[t.bodyMedium, styles.tileLabel, { color: c.textSecondary }]}>{tr('Left over')}</Text>
        <Text style={[t.numeric, styles.num, { color: c.textPrimary }]}>{formatDuration(spare.left)}</Text>
        <Bar share={spare.left / spare.of} height={11} color={c.gold} />
        <Text style={[t.caption, styles.note, { color: c.textSecondary }]}>{tr('of the {of} you agreed on', { of: formatDuration(spare.of) })}</Text>
      </Tile>
    ));
  }

  return (
    <View style={styles.grid}>
      <Tile
        wide
        tone="gold"
        label={f.won ? tr('Won back this week: {time}', { time: formatDuration(story.wonBack) }) : tr('{time} a day', { time: formatDuration(story.avg) })}
      >
        <View style={styles.spread}>
          <View style={{ gap: 1, flexShrink: 1 }}>
            <Text style={[t.bodyMedium, styles.tileLabel, { color: c.textPrimary }]}>{f.won ? tr('Won back') : tr('A day in your apps')}</Text>
            <Text numberOfLines={1} style={[t.numeric, styles.hero, { fontSize: numberSize(formatDuration(f.won ? story.wonBack : story.avg), 36), color: c.textPrimary }]}>
              {formatDuration(f.won ? story.wonBack : story.avg)}
            </Text>
            {f.won && story.wonBackChange !== null && story.wonBackChange !== 0 ? (
              <Text style={[t.caption, styles.note, { color: story.wonBackChange > 0 ? c.link : c.amber }]}>
                {tr('{change} vs last week', { change: signed(story.wonBackChange) })}
              </Text>
            ) : !f.won && story.before > 0 ? (
              <Text style={[t.caption, styles.note, { color: c.textSecondary }]}>{tr('Before Turtle Mode: {time}', { time: formatDuration(story.before) })}</Text>
            ) : null}
          </View>
          <View style={{ width: 132 }}>
            <DayBars story={story} height={60} bar={c.goldBorder} best={c.bar} line={c.textMuted} />
          </View>
        </View>
      </Tile>

      {f.weeks && !teaser ? (
        <Tile wide label={tr('Time a day went from {from} to {to}', { from: formatDuration(f.weeks[0]!.avg), to: formatDuration(f.weeks.at(-1)!.avg) })}>
          <View style={styles.spread}>
            <Text style={[t.bodyMedium, styles.tileLabel, { color: c.textSecondary }]}>{trCount(f.weeks.length, 'Time a day · last {n} week', 'Time a day · last {n} weeks')}</Text>
            {story.improvingStreak >= 2 ? (
              <Text style={[t.caption, styles.badge, { color: c.goldText, backgroundColor: c.goldTint }]}>
                {tr('{n} weeks better in a row', { n: story.improvingStreak })}
              </Text>
            ) : story.bestWeek ? (
              <Text style={[t.caption, styles.badge, { color: c.goldText, backgroundColor: c.goldTint }]}>{tr('Your best week yet')}</Text>
            ) : null}
          </View>
          <TrendLine values={f.weeks.map((w) => w.avg)} height={60} color={c.bar} dot={c.textMuted} />
          <View style={styles.spread}>
            <Text style={[t.caption, styles.note, { color: c.textSecondary }]}>{formatDuration(f.weeks[0]!.avg)}</Text>
            <Text style={[t.caption, styles.note, { color: c.link }]}>{formatDuration(f.weeks.at(-1)!.avg)}</Text>
          </View>
        </Tile>
      ) : null}

      {totalApps > 0 && apps.length > 0 ? (
        <Tile wide>
          <View style={styles.spread}>
            <Text style={[t.bodyMedium, styles.tileLabel, { color: c.textSecondary }]}>
              {teaser ? tr('Your top app') : tr('Where it went · {time}', { time: formatDuration(totalApps) })}
            </Text>
            {compareApps ? <Text style={[t.caption, styles.note, { color: c.textMuted }]}>{tr('vs last week')}</Text> : null}
          </View>
          {teaser ? null : (
            <View style={styles.stack} accessible={false} importantForAccessibility="no-hide-descendants">
              {story.apps.map((a, i) => (
                <View key={a.pkg || 'other'} style={{ flex: a.minutes, backgroundColor: a.other ? OTHER_COLOR : APP_COLORS[i] }} />
              ))}
            </View>
          )}
          <View style={styles.legend}>
            {apps.map((a, i) => {
              const delta = a.minutes - a.previous;
              return (
                <View
                  key={a.pkg || 'other'}
                  accessible
                  accessibilityLabel={compareApps ? `${nameOf(a)}, ${formatDuration(a.minutes)}, ${signed(delta)}` : `${nameOf(a)}, ${formatDuration(a.minutes)}`}
                  style={styles.legendItem}
                >
                  <View style={[styles.swatch, { backgroundColor: a.other ? OTHER_COLOR : APP_COLORS[i] }]} />
                  <Text numberOfLines={1} style={[t.bodyMedium, styles.legendText, { flex: 1, color: c.textPrimary }]}>{nameOf(a)}</Text>
                  <Text style={[t.bodyMedium, styles.legendText, { color: c.textSecondary }]}>{formatDuration(a.minutes)}</Text>
                  {compareApps ? (
                    <Text style={[t.bodyMedium, styles.legendText, styles.legendDelta, { color: delta <= 0 ? c.link : c.amber }]}>{delta === 0 ? '=' : signed(delta)}</Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        </Tile>
      ) : null}

      {teaser ? null : small.map((tile, i) => tile(small.length % 2 === 1 && i === small.length - 1))}

      {f.years !== null && !teaser ? (
        <Tile wide tone="mint" label={tr('Kept up, that is {n} years back by age 80', { n: formatYears(f.years) })}>
          <View style={styles.spread}>
            <Text style={[t.bodyMedium, { flex: 1, fontSize: 15, lineHeight: 20, color: c.textPrimary }]}>{tr('Kept up, by age 80')}</Text>
            <Text style={[t.numeric, { fontSize: 24, lineHeight: 29, color: c.link }]}>{tr('+{n} years', { n: formatYears(f.years) })}</Text>
          </View>
        </Tile>
      ) : null}
    </View>
  );
}

/** Someone's place in the game, on the shared image. */
export type ShareGame = { rank: string; shells: string; place: string | null };

/** The shared image, 360 × 640, always by day: totals only, never which apps. */
export function WeekReportCard({ story, game = null }: { story: WeekStory; game?: ShareGame | null }) {
  const { t } = useTheme();
  const f = facts(story);
  const range = formatWeekRange(new Date(keyStart(story.range.first)));
  const stats: { big: string; small: string; tone: Tone }[] = [];
  if (story.opens.now > 0) {
    stats.push({
      big: String(story.opens.now), tone: 'sky',
      small: story.opens.previous !== null && story.opens.previous > story.opens.now ? tr('opens a day, {n} fewer', { n: story.opens.previous - story.opens.now }) : tr('opens a day'),
    });
  }
  if (f.letGo !== null) stats.push({ big: `${f.letGo}%`, small: tr('of the times, I did something else'), tone: 'mint' });
  if (f.spare && f.spare.left > 0) stats.push({ big: formatDuration(f.spare.left), small: tr('left over from what I agreed on'), tone: 'coral' });
  if (f.years !== null) stats.push({ big: tr('+{n} yrs', { n: formatYears(f.years) }), small: tr('back by age 80'), tone: 'mint' });
  const gold = toneOf(DAY, 'gold');

  return (
    <View style={styles.card}>
      <View style={styles.cloud} />
      <ShareHeader range={range} />
      <View style={[styles.cardTile, styles.cardHero, { backgroundColor: gold.tint, borderColor: gold.border }]}>
        <View style={{ flex: 1, gap: 2, paddingVertical: 14 }}>
          <Text style={[t.bodyMedium, { fontSize: 15, lineHeight: 19, color: DAY.textPrimary }]}>{f.won ? tr('I won back') : tr('A day in my apps')}</Text>
          <Text numberOfLines={1} style={[t.numeric, { fontSize: numberSize(formatDuration(f.won ? story.wonBack : story.avg), 40), lineHeight: 46, color: DAY.textPrimary }, styles.whole]}>
            {formatDuration(f.won ? story.wonBack : story.avg)}
          </Text>
          {f.won && story.wonBackChange !== null && story.wonBackChange > 0 ? <Text style={[t.caption, styles.note, { color: DAY.link }]}>{tr('{change} vs last week', { change: signed(story.wonBackChange) })}</Text> : null}
        </View>
        <Turtle pose="trophy" height={148} style={{ marginBottom: -8, marginRight: -4 }} />
      </View>
      <View style={[styles.cardTile, { backgroundColor: DAY.glass, borderColor: DAY.glassBorder }]}>
        <Text style={[t.bodyMedium, styles.tileLabel, { color: DAY.textSecondary }]}>{tr('My week, day by day')}</Text>
        <DayBars story={story} height={66} bar="#8CE3D2" best={DAY.bar} line={DAY.textMuted} />
      </View>
      <View style={styles.grid}>
        {stats.slice(0, 4).map((s) => (
          <View key={s.small} style={[styles.cardTile, styles.half, { backgroundColor: toneOf(DAY, s.tone).tint, borderColor: toneOf(DAY, s.tone).border }]}>
            <Text style={[t.numeric, { fontSize: 23, lineHeight: 28, color: DAY.textPrimary }]}>{s.big}</Text>
            <Text style={[t.caption, styles.note, { color: DAY.textSecondary }]}>{s.small}</Text>
          </View>
        ))}
      </View>
      {game ? (
        <Text style={[t.bodyMedium, { fontSize: 15, lineHeight: 20, textAlign: 'center', color: DAY.link }]}>{[game.rank, game.shells, ...(game.place ? [game.place] : [])].join(' · ')}</Text>
      ) : null}
      <View style={{ flex: 1 }} />
      <ShareFooter />
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { padding: 14, borderRadius: 22, borderWidth: 2, borderBottomWidth: 4, gap: 6 },
  wide: { width: '100%' },
  half: { flexBasis: '47%', flexGrow: 1 },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  // The number people share is never cut short; the words next to it wrap instead.
  whole: { flexShrink: 0 },
  tileLabel: { fontSize: 14, lineHeight: 19 },
  note: { fontSize: 13, lineHeight: 17 },
  hero: { fontSize: 36, lineHeight: 40 },
  num: { fontSize: 27, lineHeight: 32 },
  badge: { fontSize: 12, lineHeight: 16, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99, overflow: 'hidden' },
  beforeLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: 2, borderStyle: 'dashed' },
  stack: { flexDirection: 'row', height: 16, borderRadius: 8, overflow: 'hidden', gap: 2 },
  // One app per line: two next to each other cut the names off on a narrow phone.
  legend: { gap: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendText: { fontSize: 15, lineHeight: 20 },
  legendDelta: { minWidth: 62, textAlign: 'right' },
  swatch: { width: 12, height: 12, borderRadius: 4 },
  hours: { flexDirection: 'row', alignItems: 'flex-end', gap: 1.5, height: 38 },
  card: { width: 360, height: 640, padding: 20, gap: 10, backgroundColor: DAY.bg, overflow: 'hidden' },
  cloud: { position: 'absolute', left: -60, right: -60, top: -190, height: 330, borderRadius: 240, backgroundColor: DAY.cloud },
  cardHero: { flexDirection: 'row', alignItems: 'flex-end', paddingVertical: 0, overflow: 'hidden' },
  cardTile: { padding: 12, borderRadius: 20, borderWidth: 2, gap: 4 },
});
