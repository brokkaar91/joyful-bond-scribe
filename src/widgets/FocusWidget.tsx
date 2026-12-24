import React from 'react';
import { FlexWidget, SvgWidget } from 'react-native-android-widget';

import { sizeToFit } from '@/lib/format';

import { T, textScale } from './text';

/**
 * The Focus widget on the home screen (Geoff, 2026-12-13: W5 "Focus kiezen").
 * The logo, and one tap to start a Focus of 15, 30 or 60 minutes or 2 hours.
 * Each button opens a ScreenLimit link (screenlimit://focus?minutes=…) that
 * starts the Focus and shows it; while one runs, the widget shows until when.
 * Texts come in as props, so the widget never needs the app's stores.
 */
export const FOCUS_OPTIONS = [15, 30, 60, 120] as const;

export type FocusWidgetText = {
  title: string;
  sub: string;
  /** "15", "30", "60", "2h": the big part of each button. */
  big: Record<(typeof FOCUS_OPTIONS)[number], string>;
  /** "min", "min", "min", "study". */
  small: Record<(typeof FOCUS_OPTIONS)[number], string>;
  runningTitle: string;
  runningSub: string;
  stop: string;
};

/** The ScreenLimit shield, for every widget. */
export const SHIELD_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 272 326"><defs><linearGradient id="g" x1="20" y1="20" x2="252" y2="306" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#6F6BFF"/><stop offset="1" stop-color="#C77DFF"/></linearGradient></defs><path d="M136 20 C172 42 210 54 246 56 C250 56 252 58 252 62 L252 160 C252 226 208 274 136 306 C64 274 20 226 20 160 L20 62 C20 58 22 56 26 56 C62 54 100 42 136 20 Z" fill="#7C6CFF" fill-opacity="0.12" stroke="url(#g)" stroke-width="30" stroke-linejoin="round"/><rect x="95" y="116" width="32" height="98" rx="16" fill="#F1EDFF"/><rect x="145" y="116" width="32" height="98" rx="16" fill="#F1EDFF"/></svg>`;

export function FocusWidget({ text, running, widthDp }: { text: FocusWidgetText; running: boolean; widthDp: number }) {
  const k = textScale();
  // What a button has inside: the widget without its edges (30) and gaps (24), over four, without its own border.
  const button = ((widthDp > 0 ? widthDp : 250) - 54) / 4 - 2;
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        padding: 14,
        borderRadius: 26,
        backgroundColor: running ? '#0B2A22' : '#0B0F1C',
        borderWidth: 1,
        borderColor: running ? '#2F8F6E' : '#262C3D',
      }}
    >
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 10 }}>
        <SvgWidget svg={SHIELD_SVG} style={{ width: 26, height: 31 }} />
        <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
          <T text={running ? text.runningTitle : text.title} size={15 * k} weight="700" color="#F3F6FF" />
          <T text={running ? text.runningSub : text.sub} size={12 * k} color="#A7B0C8" lines={2} />
        </FlexWidget>
      </FlexWidget>
      {running ? (
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'screenlimit://focus?stop=1' }}
          style={{
            marginTop: 10,
            flex: 1,
            width: 'match_parent',
            borderRadius: 18,
            backgroundColor: '#1F2A3A',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <T text={text.stop} size={15 * k} weight="700" color="#F3F6FF" />
        </FlexWidget>
      ) : (
        <FlexWidget style={{ marginTop: 10, flex: 1, width: 'match_parent', flexDirection: 'row', flexGap: 8 }}>
          {FOCUS_OPTIONS.map((m) => (
            <FlexWidget
              key={m}
              clickAction="OPEN_URI"
              clickActionData={{ uri: `screenlimit://focus?minutes=${m}` }}
              style={{
                flex: 1,
                height: 'match_parent',
                borderRadius: 18,
                backgroundColor: '#161C2B',
                borderWidth: 1,
                borderColor: '#262C3D',
                justifyContent: 'center',
                alignItems: 'center',
                flexDirection: 'column',
              }}
            >
              <T text={text.big[m]} size={sizeToFit(text.big[m], 20 * k, button)} weight="800" color="#F3F6FF" />
              <T text={text.small[m]} size={sizeToFit(text.small[m], 11 * k, button)} color="#A7B0C8" />
            </FlexWidget>
          ))}
        </FlexWidget>
      )}
    </FlexWidget>
  );
}
