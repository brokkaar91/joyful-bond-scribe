import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, SvgWidget } from 'react-native-android-widget';

import { appLink } from '@/config/trial';
import { tr } from '@/i18n';
import { sizeToFit } from '@/lib/format';
import { fits } from '@/lib/screenTimeWidget';
import { mostUrgent, type AppLeft, type Bar as ClosedBar, type TurnsView } from '@/lib/timeLeft';

import { SHIELD_SVG, SHIELD_UP_SVG, TONES, brandSvg, shieldSvg } from './drawings';
import { T, textScale } from './text';

/**
 * The agreements on the home screen, in one row (Geoff, 2026-12-27: "De widget
 * mag wat kleiner, en passend hoe onze app nu werkt"): the shield that empties
 * with everything together, each app with a dot per turn as on Today, and one
 * button that closes them all for half an hour. While a turn runs its minutes
 * stand under the app, green like next to the phone's clock; while everything is
 * closed there is a blue bar instead, with how long it still takes.
 *
 * Made higher on the home screen it gets a second row, with four lengths to
 * choose from. Everything comes in as props: the widget never reads the app's stores.
 */
export type TimeLeftWidgetProps = {
  /** Null: no app has an agreement yet. */
  turns: TurnsView | null;
  /** The phone's own app icons (PNG, base64). */
  icons: Record<string, string>;
  /** "Quiet time" or a set time that closes them all. */
  bar: ClosedBar | null;
  widthDp: number;
  heightDp: number;
};

export const QUIET_OPTIONS = [15, 30, 60, 120] as const;
/** What the one button of the small widget does. */
const ONE_TAP = 30;

const WHITE = '#F3F6FF';
const SOFT = '#A7B0C8';
const NIGHT = '#0A1120';
const BLUE = TONES.closed;
/** Behind and around everything that closes. */
const BLUE_FILL = '#10283B';
const BLUE_LINE = '#2F6484';
const EMPTY = '#20263A';
/** The most apps side by side: more and they are too small to read. */
const MAX_APPS = 4;
/** More turns than this are a number: that many dots say less. */
const MAX_DOTS = 5;
const MIN_TOUCH = 46;
/** From this height on there is a second row. */
const TWO_ROWS = 132;

/** Text scale, and the room inside in dp. */
type Room = { k: number; room: number; height: number };

/** About how wide a text is, in dp, with a little to spare. */
const textWidth = (text: string, size: number) => Math.ceil(text.length * size * 0.56) + 2;

const open = (uri: string) => ({ clickAction: 'OPEN_URI', clickActionData: { uri } });

function Bar({ share, color, track, height }: { share: number; color: `#${string}`; track: `#${string}`; height: number }) {
  const full = Math.round(Math.min(1, Math.max(0, share)) * 100);
  return (
    <FlexWidget style={{ width: 'match_parent', height, borderRadius: height / 2, backgroundColor: track, flexDirection: 'row' }}>
      {full > 0 ? <FlexWidget style={{ flex: Math.max(4, full), height, borderRadius: height / 2, backgroundColor: color }} /> : null}
      {full < 100 ? <FlexWidget style={{ flex: Math.max(1, 100 - full), height }} /> : null}
    </FlexWidget>
  );
}

function AppPicture({ app, icon, size }: { app: AppLeft; icon?: string; size: number }) {
  const known = icon ? null : brandSvg(app.pkg);
  return (
    <OverlapWidget style={{ width: size, height: size }}>
      {icon ? (
        <ImageWidget image={`data:image/png;base64,${icon}`} imageWidth={size} imageHeight={size} radius={size * 0.26} style={{ width: size, height: size }} />
      ) : known ? (
        <SvgWidget svg={known} style={{ width: size, height: size }} />
      ) : (
        <FlexWidget style={{ width: size, height: size, borderRadius: size * 0.26, backgroundColor: '#2A3147', justifyContent: 'center', alignItems: 'center' }}>
          <T text={app.label.charAt(0).toUpperCase()} size={size * 0.5} weight="700" color={WHITE} />
        </FlexWidget>
      )}
      {/* Used up for today, or closed: the icon steps back. */}
      {app.tone === 'out' ? <FlexWidget style={{ width: size, height: size, borderRadius: size * 0.26, backgroundColor: 'rgba(11, 15, 28, 0.66)' }} /> : null}
    </OverlapWidget>
  );
}

/** The minutes of a turn that runs: the green bar that also stands next to the phone's clock. */
function Running({ text, k, height }: { text: string; k: number; height: number }) {
  return (
    <FlexWidget style={{ height, borderRadius: height / 2, backgroundColor: TONES.runs, paddingHorizontal: 6 * k, justifyContent: 'center', alignItems: 'center' }}>
      <T text={text} size={10.5 * k} weight="800" color={NIGHT} />
    </FlexWidget>
  );
}

/** What is left of one app, under its icon: a dot per turn, or a word when there is nothing to count. */
function Under({ app, k, width, height }: { app: AppLeft; k: number; width: number; height: number }) {
  if (app.tone === 'runs') return <Running text={app.short} k={k} height={height} />;
  const dots = app.tone === 'turns' && app.of > 0 && app.of <= MAX_DOTS;
  return (
    <FlexWidget style={{ width, height, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexGap: app.of > 4 ? 2 : 3 }}>
      {dots
        ? Array.from({ length: app.of }, (_, i) => <FlexWidget key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: i < app.left ? TONES.turns : '#3A4159' }} />)
        : <T text={app.short} size={sizeToFit(app.short, 11 * k, width)} weight="700" color={app.tone === 'out' ? TONES.out : '#E2E7F5'} />}
    </FlexWidget>
  );
}

/** The apps next to each other, as many as there is room for, and those as large as fits. */
function Apps({ turns, icons, k, room, height }: { turns: TurnsView; icons: Record<string, string> } & Room) {
  // Everything closed until tomorrow: the words next to them say so.
  const under = turns.shut ? 0 : Math.ceil(14 * k);
  const gap = turns.shut ? 0 : 4;
  const column = 38 * Math.min(k, 1.1);
  const count = Math.max(1, Math.min(MAX_APPS, turns.apps.length, Math.floor((room + 4) / (column + 4))));
  const size = Math.round(Math.max(22, Math.min(36, height - under - gap)));
  return (
    <FlexWidget style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' }}>
      {mostUrgent(turns.apps, count).map((app) => (
        <FlexWidget key={app.pkg} style={{ width: column, flexDirection: 'column', alignItems: 'center', flexGap: gap }}>
          <AppPicture app={app} icon={icons[app.pkg]} size={size} />
          {under > 0 ? <Under app={app} k={k} width={column} height={under} /> : null}
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

/** One app has the whole width: its name, what is left, and a piece of the bar per turn. */
function One({ app, icon, k, room, height }: { app: AppLeft; icon?: string } & Room) {
  const size = Math.round(Math.max(26, Math.min(38, height - 4)));
  const words = room - size - 10;
  // What is left steps down a size when it and the name don't fit next to each other. Then the name goes: the icon says it too.
  const beside = [17, 15, 13].find((s) => fits(app.label, 13 * k, words - textWidth(app.long, s * k) - 6));
  const long = beside ?? sizeToFit(app.long, 17 * k, words) / k;
  const color = TONES[app.tone];
  const bar = height >= 40 * k ? 8 : 6;
  return (
    <FlexWidget style={{ flex: 1, flexDirection: 'row', alignItems: 'center', flexGap: 10 }}>
      <AppPicture app={app} icon={icon} size={size} />
      <FlexWidget style={{ flex: 1, flexDirection: 'column', flexGap: 5 }}>
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
          {beside ? (
            <FlexWidget style={{ flex: 1 }}>
              <T text={app.label} size={13 * k} weight="700" color="#E2E7F5" />
            </FlexWidget>
          ) : null}
          <T text={app.long} size={long * k} weight="800" color={app.tone === 'out' ? SOFT : app.tone === 'runs' ? TONES.runs : WHITE} />
        </FlexWidget>
        {app.tone !== 'runs' && app.of > 0 ? (
          <FlexWidget style={{ width: 'match_parent', height: bar, flexDirection: 'row', flexGap: 4 }}>
            {Array.from({ length: app.of }, (_, i) => (
              <FlexWidget key={i} style={{ flex: 1, height: bar, borderRadius: bar / 2, backgroundColor: i < app.left ? color : EMPTY }} />
            ))}
          </FlexWidget>
        ) : (
          <Bar share={app.share} color={color} track={EMPTY} height={bar} />
        )}
      </FlexWidget>
    </FlexWidget>
  );
}

/** Two lines of words next to the shield. */
function Words({ title, text, k, room, height }: { title: string; text: string } & Room) {
  const lines = fits(text, 11 * k, room) ? 1 : 2;
  const both = height >= (17 + 14 * lines) * k;
  return (
    <FlexWidget style={{ width: room, flexDirection: 'column' }}>
      <T text={title} size={sizeToFit(title, 15 * k, room)} weight="800" color={WHITE} />
      {both && text ? <T text={text} size={11 * k} color={SOFT} lines={lines} /> : null}
    </FlexWidget>
  );
}

/** Closed for a while: until when, how long that still takes, and a bar that empties. A tap opens ScreenLimit. */
function Closed({ bar, k, room, height, boxed = false }: { bar: ClosedBar; boxed?: boolean } & Room) {
  const inside = room - (boxed ? 26 : 0);
  // Narrow and large text: how long it still takes matters most, so the words next to it go first.
  const until = [bar.until, tr('Closed')].find((words) => fits(words, 13 * k, inside - textWidth(bar.left, 15 * k) - 8)) ?? '';
  return (
    <FlexWidget
      {...open(appLink('focus?stop=1'))}
      style={{
        height, justifyContent: 'center', flexDirection: 'column', flexGap: 6,
        ...(boxed ? { width: 'match_parent', borderRadius: 16, backgroundColor: BLUE_FILL, borderWidth: 1, borderColor: BLUE_LINE, paddingHorizontal: 12 } : { flex: 1 }),
      }}
    >
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget style={{ flex: 1 }}>
          <T text={until} size={13 * k} weight="700" color={BLUE} />
        </FlexWidget>
        <T text={bar.left} size={15 * k} weight="800" color={WHITE} />
      </FlexWidget>
      <Bar share={bar.share} color={BLUE} track="#1D415A" height={8} />
    </FlexWidget>
  );
}

const button = { borderRadius: 16, backgroundColor: BLUE_FILL, borderWidth: 1, borderColor: BLUE_LINE, justifyContent: 'center', alignItems: 'center', flexDirection: 'column' } as const;

/** Everything closed for half an hour, with one tap. */
function CloseAll({ k, width, height }: { k: number; width: number; height: number }) {
  const high = Math.min(26, height - 18 * k);
  return (
    <FlexWidget {...open(appLink(`focus?minutes=${ONE_TAP}`))} style={{ ...button, width, height, flexGap: 2 }}>
      <SvgWidget svg={SHIELD_UP_SVG} style={{ width: Math.round((high * 272) / 326), height: Math.round(high) }} />
      <T text={tr('{m} min', { m: ONE_TAP })} size={11 * k} weight="700" color={WHITE} />
    </FlexWidget>
  );
}

/** The second row: as many of the four lengths as keep a button you can hit. */
function Lengths({ k, room, height }: Room) {
  const label = tr('Quiet');
  const words = textWidth(label, 13 * k);
  const big = { 15: '15', 30: '30', 60: '60', 120: '2' };
  const small = { 15: tr('min'), 30: tr('min'), 60: tr('min'), 120: tr('hours') };
  const across = (n: number) => (room - words - n * 7) / n;
  const options = across(4) >= MIN_TOUCH ? QUIET_OPTIONS : QUIET_OPTIONS.slice(0, 3);
  const inside = across(options.length) - 4;
  return (
    <FlexWidget style={{ width: 'match_parent', height, flexDirection: 'row', alignItems: 'center', flexGap: 7 }}>
      <FlexWidget style={{ width: words }}>
        <T text={label} size={13 * k} weight="700" color="#E2E7F5" />
      </FlexWidget>
      {options.map((m) => (
        <FlexWidget key={m} {...open(appLink(`focus?minutes=${m}`))} style={{ ...button, flex: 1, height }}>
          <T text={big[m]} size={sizeToFit(big[m], 17 * k, inside)} weight="800" color={WHITE} />
          {height >= 40 * k ? <T text={small[m]} size={sizeToFit(small[m], 10 * k, inside)} color="#B9CBDD" /> : null}
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

/** Whose widget this is: the shield and the name, in the middle at the top (Geoff, 2026-12-25). */
function Name({ size }: { size: number }) {
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexGap: 5 }}>
      <SvgWidget svg={SHIELD_SVG} style={{ width: Math.round(size * 1.05), height: Math.round(size * 1.26) }} />
      <FlexWidget style={{ flexDirection: 'row' }}>
        <T text="Screen" size={size} weight="800" color={WHITE} />
        <T text="Limit" size={size} weight="800" color="#A98BFF" />
      </FlexWidget>
    </FlexWidget>
  );
}

/** The row with the shield: what is left, or what to do first. `alone`: there is no second row, so the button stands here. */
function Row({ turns, icons, bar, alone, k, room, height }: Omit<TimeLeftWidgetProps, 'widthDp' | 'heightDp'> & { alone: boolean } & Room) {
  const high = Math.min(alone ? 44 : 42, height);
  const wide = Math.round((high * 34) / 41);
  const beside = room - wide - 12;
  const only = turns?.apps.length === 1 ? turns.apps[0]! : null;
  const closed = alone ? bar : null;
  const words = turns ? Math.min(74 * k, Math.max(textWidth(turns.total, 15 * k), textWidth(turns.unit, 11 * k) * 0.92)) : 0;
  // Everything is closed until tomorrow, or for a while: then there is nothing to close.
  const push = alone && turns && !closed && !turns.shut && beside >= 160 ? 58 * Math.min(k, 1.1) : 0;
  const total = turns && !only && !push && !closed && beside - words - 10 >= 2 * 42 * k;
  const left = beside - (push ? push + 10 : 0) - (total ? words + 10 : 0);
  return (
    <FlexWidget style={{ width: 'match_parent', flex: 1, flexDirection: 'row', alignItems: 'center' }}>
      <FlexWidget {...open(appLink(turns ? 'today' : 'settings/apps'))} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', flexGap: 12 }}>
        <SvgWidget svg={turns ? shieldSvg(closed ? { share: closed.share, tone: 'closed' } : turns) : SHIELD_SVG} style={{ width: wide, height: high }} />
        {turns ? null : <Words title={tr('Choose your apps')} text={tr('Then you see here what you have left.')} k={k} room={beside} height={height} />}
        {closed ? <Closed bar={closed} k={k} room={beside} height={height} /> : null}
        {turns && total ? <Words title={turns.total} text={turns.unit} k={k} room={words} height={height} /> : null}
        {turns && only && !closed ? <One app={only} icon={icons[only.pkg]} k={k} room={left} height={height} /> : null}
        {turns && !only && !closed ? <Apps turns={turns} icons={icons} k={k} room={left} height={height} /> : null}
      </FlexWidget>
      {push ? <FlexWidget style={{ width: 10, height: 1 }} /> : null}
      {push ? <CloseAll k={k} width={push} height={Math.min(height, 58)} /> : null}
    </FlexWidget>
  );
}

export function TimeLeftWidget({ turns, icons, bar, widthDp, heightDp }: TimeLeftWidgetProps) {
  const k = textScale();
  // A launcher that doesn't know the size yet says 0: draw for four by one ordinary cells.
  const width = widthDp > 0 ? widthDp : 320;
  const height = heightDp > 0 ? heightDp : 84;
  const two = height >= TWO_ROWS;
  const side = two ? 14 : 13;
  const edge = two ? 14 : height >= 72 ? 10 : 7;
  const room = width - 2 * (side + 1);
  // The name takes a line of its own where that leaves enough for the rest; it sits closer to the edge.
  const NAME_TOP = 7;
  const nameSize = (two ? 14 : 12) * k;
  const nameLine = Math.ceil(nameSize * 1.35) + 3;
  const below = two ? Math.max(MIN_TOUCH, Math.min(62, Math.round((height - 2 * edge) * 0.34))) : 0;
  const gap = two ? 9 : 0;
  const all = height - 2 - 2 * edge - below - gap;
  const named = all + edge - NAME_TOP - nameLine >= 50 * k;
  const row = named ? all + edge - NAME_TOP - nameLine : all;
  return (
    <FlexWidget
      style={{ height: 'match_parent', width: 'match_parent', flexDirection: 'column', paddingHorizontal: side, paddingBottom: edge, paddingTop: named ? NAME_TOP : edge, borderRadius: 26, backgroundColor: '#0B0F1C', borderWidth: 1, borderColor: '#262C3D' }}
    >
      {named ? <Name size={nameSize} /> : null}
      <Row turns={turns} icons={icons} bar={bar} alone={!two} k={k} room={room} height={row} />
      {two ? <FlexWidget style={{ width: 1, height: gap }} /> : null}
      {two ? bar ? <Closed bar={bar} k={k} room={room} height={below} boxed /> : <Lengths k={k} room={room} height={below} /> : null}
    </FlexWidget>
  );
}
