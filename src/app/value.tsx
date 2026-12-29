import React, { useEffect, useState } from 'react';
import { Share, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import {
  DurationSlider,
  GlassCard,
  PrimaryButton,
  Segmented,
  SettingsScreen,
  UsageAccessNotice,
  useNeedsUsageAccess,
} from '@/components';
import { PLAN_AMOUNTS, PREMIUM_PREVIEW, euro } from '@/config/billing';
import { getSetting, setSetting } from '@/db/repositories';
import { language, tr, trCount } from '@/i18n';
import { phoneRegion } from '@/i18n/detect';
import { formatDecimal, formatDuration } from '@/lib/format';
import { sumPackages } from '@/lib/usage';
import {
  DEFAULT_HOUR_VALUE,
  HOUR_VALUE_STOPS,
  monthlyCost,
  valueSummary,
  type Cost,
} from '@/lib/value';
import { formatYears, MIN_PACE_DAYS, yearsAtPace } from '@/lib/years';
import * as systemUsage from '@/services/usage';
import { useCounted } from '@/simple/useCounted';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { APP_NAME } from '@/config/brand';
import { space, useTheme } from '@/theme';

type Way = 'life' | 'money';

/** Dollars on a phone from the US, where the plans have the same numbers in dollars; euros elsewhere. */
function currency(): '$' | '€' {
  return phoneRegion() === 'US' ? '$' : '€';
}

/** A whole amount: "€468", "$468", and "468 €" in German and French, like the prices from Google. */
function whole(n: number): string {
  if (currency() === '$') return `$${n}`;
  return language() === 'de' || language() === 'fr' ? `${n}\u00a0€` : `€${n}`;
}

/** "€0.11", "€3.33", and whole amounts from 100 ("€468"), the way people say them. */
function money(n: number): string {
  if (n === 0) return whole(0);
  if (n >= 100) return whole(Math.round(n));
  return currency() === '$' ? `$${n.toFixed(2)}` : euro(n);
}

/** "15", "17.5" → "€15", "€17,50". */
function hourValueLabel(v: number): string {
  return Number.isInteger(v) ? whole(v) : money(v);
}

function planName(cost: Cost): string {
  switch (cost.plan) {
    case 'free': return tr('Free version');
    case 'trial': return tr('Free trial');
    case 'monthly': return tr('Monthly plan');
    case 'student': return tr('Student plan');
    case 'lifetime': return tr('Premium for life');
    default: return tr('Yearly plan');
  }
}

/**
 * "What Turtle Mode brings you" (Geoff, 2026-10-04: VV1, with VW3 and VW4 up
 * front). The last 30 complete days since the start: the time that came back,
 * told two ways (in years by 80, and in money), what an hour of yours is worth (you choose), the scale, and
 * the day it paid for itself. Hours are measured (src/lib/usage.ts timeBack),
 * the price is the plan's listed price, and nothing here is a promise.
 */
export default function ValueScreen() {
  const { c, t } = useTheme();
  const needsUsage = useNeedsUsageAccess();
  const settings = useSettings();
  const entitlement = usePremium((s) => s.entitlement);
  const [perDay, setPerDay] = useState<number[] | null>(null);
  const [hourValue, setHourValue] = useState(DEFAULT_HOUR_VALUE);
  const [way, setWay] = useState<Way>('life');

  const chosen = useCounted();
  const baseline = settings.baseline;
  const before = baseline ? [...chosen].reduce((sum, pkg) => sum + (baseline.perAppDailyMinutes[pkg] ?? 0), 0) : 0;

  useEffect(() => {
    void getSetting<number>('hourValue', DEFAULT_HOUR_VALUE).then(setHourValue).catch(() => undefined);
  }, []);

  useEffect(() => {
    void systemUsage
      .daysSince(settings.startedAt, 30)
      .then((days) => setPerDay(days.filter((d) => d.total > 0).map((d) => Math.max(0, before - sumPackages(d, chosen)))))
      .catch(() => setPerDay([]));
  }, [settings.startedAt, before, chosen]);

  const now = Date.now();
  // A test build unlocks Premium without a purchase; price it as the yearly plan, and say so.
  const testPrice = PREMIUM_PREVIEW && !entitlement.active;
  const cost = testPrice
    ? { perMonth: PLAN_AMOUNTS.yearly / 12, plan: 'yearly' as const }
    : monthlyCost(entitlement, PLAN_AMOUNTS, now, settings.startedAt);

  function changeHourValue(v: number) {
    setHourValue(v);
    void setSetting('hourValue', v).catch(() => undefined);
  }

  if (needsUsage) {
    return (
      <SettingsScreen backLabel={tr('Back')} title={tr('What Turtle Mode brings you')}>
        <UsageAccessNotice what={tr('what Turtle Mode brings you')} />
      </SettingsScreen>
    );
  }

  if (!perDay || perDay.length === 0 || before <= 0) {
    return (
      <SettingsScreen backLabel={tr('Back')} title={tr('What Turtle Mode brings you')}>
        <GlassCard style={{ gap: space.sm }}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{perDay ? tr('Your first full day is still running') : tr('Reading your days…')}</Text>
          {perDay ? (
            <Text style={[t.body, { color: c.textSecondary }]}>
              {tr('Tomorrow this screen fills with what really came back, measured against your week before Turtle Mode.')}
            </Text>
          ) : null}
        </GlassCard>
      </SettingsScreen>
    );
  }

  const v = valueSummary(perDay, cost, hourValue);
  const back = formatDuration(Math.round(v.minutesBack));
  const years = yearsAtPace(v.minutesBack / v.days, settings.age, v.days);
  const free = v.cost === 0;
  const period = trCount(v.days, 'Your first day', 'Your last {n} days');

  function share() {
    const text = free
      ? tr('{app} gave me {time} back in {days} days. It cost me nothing.', { app: APP_NAME, time: back, days: v.days })
      : tr('{app} gave me {time} back in {days} days, for {cost}. About {perHour} an hour.', {
          app: APP_NAME, time: back, days: v.days, cost: money(v.cost), perHour: money(v.perHour ?? 0),
        });
    void Share.share({ message: text }).catch(() => undefined);
  }

  return (
    <SettingsScreen
      backLabel={tr('Back')}
      title={tr('What Turtle Mode brings you')}
      subtitle={`${period} · ${planName(cost)} · ${tr('measured on this phone')}`}
    >
      {/* 1 · Two ways to see it (VW3; films, sleep and books went on 2026-10-13) */}
      <Section n={1} title={tr('{time} back. What is that?', { time: back })} sub={tr('Two ways to see it')} />
      <Segmented<Way>
        value={way}
        onChange={setWay}
        options={[
          { value: 'life', label: tr('Life') },
          { value: 'money', label: tr('Money') },
        ]}
      />
      <GlassCard style={[styles.way, { backgroundColor: c.goldTint, borderColor: c.goldBorder }]}>
        <WayCard way={way} v={v} years={years} free={free} />
      </GlassCard>

      {/* 2 · What is an hour of yours worth? (VW4) */}
      <Section n={2} title={tr('What is an hour of yours worth?')} sub={tr('You choose. We only do the sum.')} />
      <GlassCard style={{ gap: space.md }}>
        <DurationSlider
          label={tr('An hour of my time')}
          value={hourValue}
          stops={HOUR_VALUE_STOPS}
          ticks={[5, 15, 30, 50]}
          format={hourValueLabel}
          stepLabels={[tr('Less'), tr('More')]}
          size={36}
          onChange={changeHourValue}
        />
        <View style={styles.pair}>
          <View style={[styles.half, { backgroundColor: c.coralTint, borderColor: c.coralBorder }]}>
            <Text style={[t.bodyMedium, { fontSize: 15, color: c.coralText }]}>{tr('You paid')}</Text>
            <Text style={[t.title, { color: c.textPrimary }]}>{money(v.cost)}</Text>
            <Text style={[t.caption, { color: c.textMuted }]}>{free ? planName(cost) : trCount(v.days, 'for {n} day', 'for {n} days')}</Text>
          </View>
          <View style={[styles.half, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]}>
            <Text style={[t.bodyMedium, { fontSize: 15, color: c.link }]}>{tr('You got back')}</Text>
            <Text style={[t.title, { color: c.textPrimary }]}>{money(v.valueBack)}</Text>
            <Text style={[t.caption, { color: c.textMuted }]}>{tr('{time} × {value}', { time: back, value: hourValueLabel(hourValue) })}</Text>
          </View>
        </View>
        <View style={styles.multiple}>
          <Text style={[t.display, { fontSize: 52, lineHeight: 58, color: c.link }]}>
            {v.multiple === null ? tr('Free') : v.multiple >= 10 ? `${Math.round(v.multiple)}×` : `${formatDecimal(v.multiple)}×`}
          </Text>
          <Text style={[t.body, { textAlign: 'center', color: c.textSecondary }]}>
            {v.multiple === null
              ? tr('All of this time came back without paying anything.')
              : v.multiple >= 1
                ? tr('your money back, in your own time. Premium paid for itself in the first {minutes} minutes of it.', { minutes: Math.max(1, Math.ceil(v.costInMinutes)) })
                : tr('your money back so far. Every hour that comes back adds to it.')}
          </Text>
        </View>
      </GlassCard>

      {/* 3 · Worth it? (VW2) */}
      <Section n={3} title={tr('Worth it?')} sub={tr('What you paid against what came back')} />
      <GlassCard style={{ alignItems: 'center', gap: space.xs }}>
        <Scale paid={money(v.cost)} got={formatDuration(Math.round(v.minutesBack))} tilt={v.valueBack > v.cost ? 1 : v.valueBack < v.cost ? -1 : 0} />
        <View style={styles.scaleLabels}>
          <Text style={[t.caption, { color: c.textMuted }]}>{tr('What you paid')}</Text>
          <Text style={[t.caption, { color: c.textMuted }]}>{tr('What you got back')}</Text>
        </View>
      </GlassCard>

      {/* 4 · When it paid for itself (VW5) */}
      <Section
        n={4}
        title={
          v.breakEvenDay === 0
            ? tr('It cost you nothing')
            : v.breakEvenDay
              ? tr('It paid for itself on day {n}', { n: v.breakEvenDay })
              : tr('Not paid for itself yet')
        }
        sub={v.breakEvenDay === null ? tr('At {value} an hour. Every hour back moves the line up.', { value: hourValueLabel(hourValue) }) : tr('Every day after that is pure time back')}
      />
      <GlassCard style={{ paddingHorizontal: space.sm }}>
        <BreakEven perDay={v.perDay} costMinutes={free ? 0 : v.costInMinutes} breakEvenDay={v.breakEvenDay} />
      </GlassCard>

      <PrimaryButton label={tr('Share my month')} onPress={share} />
      <Text style={[t.caption, { textAlign: 'center', color: c.textMuted }]}>
        {testPrice
          ? tr('Test version: priced as the yearly plan. Hours are measured on this phone and compared with your week before Turtle Mode.')
          : tr('Hours are measured on this phone and compared with your week before Turtle Mode. The price is your plan’s; the value of an hour is the one you chose.')}
      </Text>
    </SettingsScreen>
  );
}

function Section({ n, title, sub }: { n: number; title: string; sub: string }) {
  const { c, t } = useTheme();
  return (
    <View style={styles.section}>
      <View style={[styles.number, { backgroundColor: c.lime, borderColor: c.ink }]}><Text style={[t.button, { fontSize: 15, lineHeight: 20, color: c.textOnAccent }]}>{n}</Text></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text accessibilityRole="header" style={[t.title, { fontSize: 21, lineHeight: 26, color: c.textPrimary }]}>{title}</Text>
        <Text style={[t.caption, { color: c.textMuted }]}>{sub}</Text>
      </View>
    </View>
  );
}

function WayCard({
  way, v, years, free,
}: {
  way: Way;
  v: ReturnType<typeof valueSummary>;
  years: number | null;
  free: boolean;
}) {
  const { c, t } = useTheme();
  const big = (text: string) => <Text style={[t.display, { fontSize: 40, lineHeight: 46, color: c.textPrimary }]}>{text}</Text>;
  const say = (text: string) => <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>{text}</Text>;
  switch (way) {
    case 'money':
      return (
        <>
          {big(free ? money(0) : tr('{price} an hour', { price: money(v.perHour ?? 0) }))}
          {say(free
            ? tr('Everything that came back cost you nothing.')
            : tr('You paid {cost} for these days: that is what every hour that came back cost you.', { cost: money(v.cost) }))}
        </>
      );
    case 'life':
      if (years === null) {
        return (
          <>
            {big(tr('{time} a day', { time: formatDuration(Math.round(v.minutesBack / v.days)) }))}
            {say(tr('After {n} full days we can say what that means for the years ahead.', { n: MIN_PACE_DAYS }))}
          </>
        );
      }
      return (
        <>
          {big(tr('{years} years by 80', { years: formatYears(years) }))}
          {say(tr('If you keep this pace, {perDay} a day until you are 80. Waking hours only.', { perDay: formatDuration(Math.round(v.minutesBack / v.days)) }))}
        </>
      );
  }
}

/** The balance (VW2): it tips towards whatever weighs more at your hour value. */
function Scale({ paid, got, tilt }: { paid: string; got: string; tilt: -1 | 0 | 1 }) {
  const { c, t } = useTheme();
  const angle = tilt * 12;
  return (
    <Svg width={300} height={170} viewBox="0 0 346 196" accessibilityLabel={tr('A scale: {paid} against {got}', { paid, got })}>
      <Path d="M173 40v140M120 186h106" stroke={c.textMuted} strokeWidth={4} strokeLinecap="round" />
      <G rotation={angle} origin="173, 40">
        <Path d="M43 40h260" stroke={c.textMuted} strokeWidth={4} strokeLinecap="round" />
        <Path d="M63 40l-28 58h56zM283 40l-28 58h56z" fill="none" stroke={c.glassBorder} strokeWidth={2} />
        <Rect x={14} y={98} width={98} height={40} rx={12} fill={c.coralTint} stroke={c.coralBorder} strokeWidth={2} />
        <SvgText x={63} y={124} textAnchor="middle" fontFamily={t.title?.fontFamily as string | undefined} fontWeight="800" fontSize={17} fill={c.textPrimary}>{paid}</SvgText>
        <Rect x={228} y={98} width={110} height={40} rx={12} fill={c.accentTint} stroke={c.accentBorder} strokeWidth={2} />
        <SvgText x={283} y={124} textAnchor="middle" fontFamily={t.title?.fontFamily as string | undefined} fontWeight="800" fontSize={17} fill={c.textPrimary}>{got}</SvgText>
      </G>
      <Circle cx={173} cy={40} r={7} fill={c.textMuted} />
    </Svg>
  );
}

/** Time back adding up day by day (VW5), against the price in minutes of your time. */
function BreakEven({ perDay, costMinutes, breakEvenDay }: { perDay: number[]; costMinutes: number; breakEvenDay: number | null }) {
  const { c, t } = useTheme();
  const [width, setWidth] = useState(0);
  const height = 170;
  const pad = { l: 8, r: 8, t: 16, b: 22 };
  const cumulative = perDay.reduce<number[]>((acc, m) => [...acc, (acc[acc.length - 1] ?? 0) + m], []);
  const max = Math.max(1, costMinutes * 1.2, cumulative[cumulative.length - 1] ?? 0);
  const w = Math.max(0, width - pad.l - pad.r);
  const h = height - pad.t - pad.b;
  const x = (i: number) => pad.l + (cumulative.length <= 1 ? w : (i / (cumulative.length - 1)) * w);
  const y = (m: number) => pad.t + h - (m / max) * h;
  const line = cumulative.map((m, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(m).toFixed(1)}`).join(' ');
  const area = cumulative.length ? `${line} L${x(cumulative.length - 1).toFixed(1)} ${y(0)} L${x(0).toFixed(1)} ${y(0)} Z` : '';
  const mark = breakEvenDay && breakEvenDay > 0 ? breakEvenDay - 1 : null;

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityLabel={tr('Time back adding up, day by day')}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Line x1={pad.l} x2={width - pad.r} y1={y(0)} y2={y(0)} stroke={c.track} strokeWidth={2} />
          {area ? <Path d={area} fill={c.accentTint} /> : null}
          {line ? <Path d={line} stroke={c.bar} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
          {costMinutes > 0 ? (
            <Line x1={pad.l} x2={width - pad.r} y1={y(costMinutes)} y2={y(costMinutes)} stroke={c.coral} strokeWidth={3} strokeDasharray="6 5" />
          ) : null}
          {mark !== null && cumulative[mark] !== undefined ? <Circle cx={x(mark)} cy={y(cumulative[mark]!)} r={7} fill={c.glass} stroke={c.ink} strokeWidth={3} /> : null}
        </Svg>
      ) : (
        <View style={{ height }} />
      )}
      <View style={styles.axis}>
        <Text style={[t.caption, { color: c.textMuted }]}>{trCount(perDay.length, '{n} day ago', '{n} days ago')}</Text>
        {costMinutes > 0 ? <Text style={[t.caption, { color: c.coralText }]}>{tr('Dashed: the price, in your time')}</Text> : null}
        <Text style={[t.caption, { color: c.textMuted }]}>{tr('Yesterday')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', marginTop: space.sm },
  way: { gap: space.sm },
  pair: { flexDirection: 'row', gap: space.sm },
  number: { width: 30, height: 30, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  half: { flex: 1, gap: 2, borderWidth: 2, borderRadius: 20, padding: space.md },
  multiple: { alignItems: 'center', gap: 4, paddingVertical: space.sm },
  scaleLabels: { flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'space-around' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
});
