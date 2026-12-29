import React from 'react';
import { FlexWidget, SvgWidget } from 'react-native-android-widget';

import { APP_NAME } from '@/config/brand';
import { appLink } from '@/config/trial';
import { tr } from '@/i18n';
import { sizeToFit } from '@/lib/format';
import { fits } from '@/lib/screenTimeWidget';
import type { Bar as ClosedBar, LeftView } from '@/lib/timeLeft';
import type { SkinId } from '@/turtle/skins';

import { Bar, Card, Push, open } from './Card';
import { LOOK, thing, turtle } from './drawings';
import { T, textScale, textWidth } from './text';

/**
 * The turtle on the home screen, in one row (Geoff, 2026-12-27: "De widget mag wat
 * kleiner"): what is left of the day in his shield, in words and in a bar, the days
 * in a row, and one button that closes everything for half an hour. While it is
 * closed there is a blue bar instead, with how long that still takes.
 *
 * Made higher on the home screen it gets a second row, with four lengths to choose
 * from. Everything comes in as props: the widget never reads the app's stores.
 */
export type TimeLeftWidgetProps = {
  /** Null: no app has an agreement yet. */
  left: LeftView | null;
  /** Days in a row. */
  streak: number;
  /** The shell he wears. */
  skin: SkinId;
  /** "Shield up" or a set time that closes them all. */
  bar: ClosedBar | null;
  widthDp: number;
  heightDp: number;
};

export const QUIET_OPTIONS = [15, 30, 60, 120] as const;
/** What the one button of the small widget does. */
const ONE_TAP = 30;
/** From this height on there is a second row. */
const TWO_ROWS = 132;
const BUTTON = 46;

type Said = { title: string; under: string; share: number | null; color: `#${string}`; track: `#${string}`; ink: `#${string}` };

/** The words next to him. */
function saidOf(left: LeftView | null, bar: ClosedBar | null): Said {
  if (!left) return { title: tr('Choose your apps'), under: tr('Then he keeps an eye on them.'), share: null, color: LOOK.bar, track: LOOK.track, ink: LOOK.soft };
  if (bar) return { title: bar.left, under: bar.until, share: bar.share, color: LOOK.sky, track: LOOK.skyTrack, ink: LOOK.skyText };
  const bars = left.pose !== 'sleep';
  return { title: left.total, under: left.unit, share: bars ? left.share : null, color: left.share <= 0.2 ? LOOK.gold : LOOK.bar, track: LOOK.track, ink: LOOK.soft };
}

/** The name of the app, and the days in a row at the other end. */
function Top({ streak, size, room }: { streak: number; size: number; room: number }) {
  const days = streak > 0 && room >= textWidth(APP_NAME, size) + 40;
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
      <FlexWidget style={{ flex: 1 }}>
        <T text={APP_NAME} size={size} font="round" color={LOOK.link} />
      </FlexWidget>
      {days ? (
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 1 }}>
          <SvgWidget svg={thing('flame')} style={{ width: size * 1.35, height: size * 1.35 }} />
          <T text={String(streak)} size={size * 1.1} font="round" color={LOOK.ink} />
        </FlexWidget>
      ) : null}
    </FlexWidget>
  );
}

function Words({ said, streak, k, room, height }: { said: Said; streak: number; k: number; room: number; height: number }) {
  const bar = said.share === null ? 0 : height >= 58 ? 11 : 9;
  const small = 12 * k;
  // The name of the app goes first when it gets low, then the small words.
  const top = height >= (13 + 26 + 15) * k + bar;
  const big = sizeToFit(said.title, Math.min(27, Math.max(17, (height - bar - (top ? 32 * k : 16 * k)) / 1.25)) * Math.min(k, 1.1), room);
  const beside = fits(said.under, small, room - textWidth(said.title, big) - 6);
  return (
    <FlexWidget style={{ flex: 1, flexDirection: 'column', justifyContent: 'center', flexGap: bar > 0 ? 3 : 0 }}>
      {top ? <Top streak={streak} size={12 * k} room={room} /> : null}
      <FlexWidget style={{ width: 'match_parent', flexDirection: beside ? 'row' : 'column', ...(beside ? { alignItems: 'flex-end' as const, flexGap: 6 } : {}) }}>
        <T text={said.title} size={big} font="round" color={LOOK.ink} />
        {beside ? (
          <FlexWidget style={{ paddingBottom: Math.round(big * 0.16) }}>
            <T text={said.under} size={small} color={said.ink} />
          </FlexWidget>
        ) : height >= (big + small) * 1.3 + bar + (top ? 16 * k : 0) ? (
          <T text={said.under} size={small} color={said.ink} lines={height >= (big + 2 * small) * 1.3 + bar + (top ? 16 * k : 0) ? 2 : 1} />
        ) : null}
      </FlexWidget>
      {said.share !== null ? <Bar share={said.share} height={bar} color={said.color} track={said.track} /> : null}
    </FlexWidget>
  );
}

/** The second row: as many of the four lengths as keep a button you can hit. */
function Lengths({ k, room, height }: { k: number; room: number; height: number }) {
  const words = 30;
  const big = { 15: '15', 30: '30', 60: '60', 120: '2' };
  const small = { 15: tr('min'), 30: tr('min'), 60: tr('min'), 120: tr('hours') };
  const across = (n: number) => (room - words - n * 8) / n;
  const options = across(4) >= BUTTON ? QUIET_OPTIONS : QUIET_OPTIONS.slice(0, 3);
  const width = Math.floor(across(options.length));
  return (
    <FlexWidget style={{ width: 'match_parent', height, flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
      <SvgWidget svg={thing('shield')} style={{ width: words, height: words }} />
      {options.map((m) => (
        <Push key={m} uri={appLink(`focus?minutes=${m}`)} width={width} height={height}>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'flex-end', flexGap: 2 }}>
            <T text={big[m]} size={18 * Math.min(k, 1.1)} font="round" color={LOOK.ink} />
            {width >= 58 * k ? (
              <FlexWidget style={{ paddingBottom: 3 }}>
                <T text={small[m]} size={11 * k} color={LOOK.ink} />
              </FlexWidget>
            ) : null}
          </FlexWidget>
          {width >= 58 * k ? null : <T text={small[m]} size={sizeToFit(small[m], 10 * k, width - 6)} color={LOOK.ink} />}
        </Push>
      ))}
    </FlexWidget>
  );
}

export function TimeLeftWidget({ left, streak, skin, bar, widthDp, heightDp }: TimeLeftWidgetProps) {
  const k = textScale();
  // A launcher that doesn't know the size yet says 0: draw for four by one ordinary cells.
  const width = widthDp > 0 ? widthDp : 320;
  const height = heightDp > 0 ? heightDp : 84;
  const two = height >= TWO_ROWS;
  const padding = { x: 12, y: two ? 12 : height >= 72 ? 7 : 4 };
  const room = width - 2 * (padding.x + 2);
  // Closed until tomorrow, or for a while: then there is nothing to close.
  const awake = left?.pose === 'guard' && !bar;
  const below = two && awake ? Math.max(BUTTON, Math.min(56, Math.round((height - 24) * 0.36))) : 0;
  const row = height - 4 - 2 * padding.y - (below > 0 ? below + 8 : 0);

  const pose = !left ? 'hello' : bar ? 'guard' : left.pose;
  // Lying down or in his shell he is wider than high.
  const high = Math.min(pose === 'guard' || pose === 'hello' ? 110 : 88, row, width * 0.3);
  const him = turtle(pose, high, { skin, ...(pose === 'guard' || pose === 'hidden' ? { drain: bar ? bar.share : (left?.share ?? 1) } : {}) });
  const said = saidOf(left, bar);
  const push = !two && awake ? 56 * Math.min(k, 1.1) : 0;
  const words = room - him.style.width - 10;
  const button = push > 0 && words - push - 10 >= 104 ? push : 0;

  return (
    <Card padding={padding} night={left?.pose === 'sleep' && !bar}>
      <FlexWidget style={{ width: 'match_parent', height: row, flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget {...open(appLink(left ? (bar ? 'focus?stop=1' : 'today') : 'settings/apps'))} style={{ flex: 1, height: row, flexDirection: 'row', alignItems: 'center', flexGap: 10 }}>
          <SvgWidget svg={him.svg} style={him.style} />
          <Words said={said} streak={left ? streak : 0} k={k} room={words - (button ? button + 10 : 0)} height={row} />
        </FlexWidget>
        {button ? <FlexWidget style={{ width: 10, height: 1 }} /> : null}
        {button ? (
          <Push uri={appLink(`focus?minutes=${ONE_TAP}`)} width={button} height={Math.min(row, 60)}>
            <SvgWidget svg={thing('shield')} style={{ width: 24, height: 24 }} />
            {row >= 46 ? <T text={tr('{m} min', { m: ONE_TAP })} size={12 * Math.min(k, 1.1)} font="round" color={LOOK.ink} /> : null}
          </Push>
        ) : null}
      </FlexWidget>
      {below > 0 ? <FlexWidget style={{ width: 1, height: 8 }} /> : null}
      {below > 0 ? <Lengths k={k} room={room} height={below} /> : null}
    </Card>
  );
}
