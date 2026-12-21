import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';

import { appLink } from '@/config/trial';

import { SHIELD_SVG } from './FocusWidget';

/**
 * The screen-time widget (Geoff, 2026-12-13: ST1 "Eén getal" and ST2 "Je week").
 * Which one shows is set in the app (Settings → Home-screen widgets); "number"
 * is the default, and "week" falls back to it when the widget is too narrow.
 * Everything comes in as props: the widget never reads the app's stores.
 */
export type ScreenTimeStyle = 'number' | 'week';

export type ScreenTimeView = {
  /** "Screen time". */
  label: string;
  /** "Whole phone · today". */
  scope: string;
  /** "▼ 34 min", for the week layout. */
  deltaShort: string;
  /** "1h 48m". */
  big: string;
  /** "▼ 34 min under your usual day", or '' when there is no usual day yet. */
  delta: string;
  /** Under the usual day (mint) or over it (amber). */
  under: boolean;
  /** 0–1: today against the usual day, for the bar. */
  fill: number;
  /** "Usual day: 2h 22m", or ''. */
  usualLabel: string;
  /** The last 7 days, oldest first, with today last. */
  days: { letter: string; minutes: number; today: boolean }[];
  /** The usual day in minutes, for the line over the bars; 0 when unknown. */
  usual: number;
  /** "Week: 2h 04m a day". */
  weekLabel: string;
};

const MINT = '#34D399';
const AMBER = '#F3B37A';

function NumberLayout({ v }: { v: ScreenTimeView }) {
  return (
    <FlexWidget style={{ height: 'match_parent', width: 'match_parent', flexDirection: 'column', justifyContent: 'space-between' }}>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
        <SvgWidget svg={SHIELD_SVG} style={{ width: 20, height: 24 }} />
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget text={v.label} style={{ fontSize: 12, fontWeight: '700', color: '#E2E7F5' }} maxLines={1} truncate="END" />
          <TextWidget text={v.scope} style={{ fontSize: 10, color: '#A7B0C8' }} maxLines={1} truncate="END" />
        </FlexWidget>
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'column' }}>
        <TextWidget text={v.big} style={{ fontSize: 32, fontWeight: '800', color: '#F3F6FF' }} />
        {v.delta ? <TextWidget text={v.delta} style={{ fontSize: 12, fontWeight: '700', color: v.under ? MINT : AMBER }} maxLines={2} /> : null}
      </FlexWidget>
      {v.usualLabel ? (
        <FlexWidget style={{ flexDirection: 'column', flexGap: 4, width: 'match_parent' }}>
          <FlexWidget style={{ width: 'match_parent', height: 8, borderRadius: 4, backgroundColor: '#20263A', flexDirection: 'row' }}>
            <FlexWidget style={{ flex: Math.max(1, Math.round(v.fill * 100)), height: 8, borderRadius: 4, backgroundColor: v.under ? MINT : AMBER }} />
            {v.fill < 1 ? <FlexWidget style={{ flex: Math.max(1, Math.round((1 - v.fill) * 100)), height: 8 }} /> : null}
          </FlexWidget>
          <TextWidget text={v.usualLabel} style={{ fontSize: 10, color: '#8E97AE' }} maxLines={1} />
        </FlexWidget>
      ) : null}
    </FlexWidget>
  );
}

function WeekLayout({ v }: { v: ScreenTimeView }) {
  const top = Math.max(v.usual, ...v.days.map((d) => d.minutes), 1);
  const BAR = 70;
  return (
    <FlexWidget style={{ height: 'match_parent', width: 'match_parent', flexDirection: 'row', flexGap: 14 }}>
      <FlexWidget style={{ width: 132, height: 'match_parent', flexDirection: 'column', justifyContent: 'space-between' }}>
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
          <SvgWidget svg={SHIELD_SVG} style={{ width: 20, height: 24 }} />
          <FlexWidget style={{ flexDirection: 'column' }}>
            <TextWidget text={v.label} style={{ fontSize: 12, fontWeight: '700', color: '#E2E7F5' }} maxLines={1} truncate="END" />
            <TextWidget text={v.scope} style={{ fontSize: 10, color: '#A7B0C8' }} maxLines={2} />
          </FlexWidget>
        </FlexWidget>
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget text={v.big} style={{ fontSize: 28, fontWeight: '800', color: '#F3F6FF' }} />
          {v.deltaShort ? <TextWidget text={v.deltaShort} style={{ fontSize: 12, fontWeight: '700', color: v.under ? MINT : AMBER }} maxLines={1} /> : null}
        </FlexWidget>
        <TextWidget text={v.weekLabel} style={{ fontSize: 11, color: '#8E97AE' }} maxLines={1} />
      </FlexWidget>
      <FlexWidget style={{ flex: 1, height: 'match_parent', flexDirection: 'column', justifyContent: 'flex-end', flexGap: 4 }}>
        <FlexWidget style={{ width: 'match_parent', height: BAR, flexDirection: 'row', alignItems: 'flex-end', flexGap: 6 }}>
          {v.days.map((d, i) => (
            <FlexWidget
              key={i}
              style={{
                flex: 1,
                height: Math.max(4, Math.round((d.minutes / top) * BAR)),
                borderRadius: 5,
                backgroundColor: v.usual > 0 && d.minutes > v.usual ? '#C9936A' : d.today ? MINT : '#1F6B55',
              }}
            />
          ))}
        </FlexWidget>
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', flexGap: 6 }}>
          {v.days.map((d, i) => (
            <FlexWidget key={i} style={{ flex: 1, alignItems: 'center' }}>
              <TextWidget text={d.letter} style={{ fontSize: 10, color: d.today ? '#F3F6FF' : '#8E97AE' }} />
            </FlexWidget>
          ))}
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}

export function ScreenTimeWidget({ view, style, widthDp }: { view: ScreenTimeView; style: ScreenTimeStyle; widthDp: number }) {
  // "Your week" needs the width of four cells; narrower, it shows the number.
  const week = style === 'week' && widthDp >= 250;
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: appLink('today') }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        padding: 14,
        borderRadius: 26,
        backgroundColor: '#0B0F1C',
        borderWidth: 1,
        borderColor: '#262C3D',
      }}
    >
      {week ? <WeekLayout v={view} /> : <NumberLayout v={view} />}
    </FlexWidget>
  );
}
