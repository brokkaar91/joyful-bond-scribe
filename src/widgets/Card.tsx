import React from 'react';
import { FlexWidget, OverlapWidget } from 'react-native-android-widget';

import { LOOK } from './drawings';

/** The parts both widgets are made of. */

export const open = (uri: string) => ({ clickAction: 'OPEN_URI', clickActionData: { uri } }) as const;

/** The card: a piece of beach with a round line around it. */
export function Card({ children, padding, night = false, uri }: { children: React.ReactNode; padding: { x: number; y: number }; night?: boolean; uri?: string }) {
  return (
    <FlexWidget
      {...(uri ? open(uri) : {})}
      style={{
        height: 'match_parent', width: 'match_parent', flexDirection: 'column', justifyContent: 'center',
        paddingHorizontal: padding.x, paddingVertical: padding.y, borderRadius: 26, borderWidth: 2, borderColor: LOOK.line,
        backgroundGradient: { from: night ? LOOK.nightFrom : LOOK.from, to: LOOK.to, orientation: 'TOP_BOTTOM' },
      }}
    >
      {children}
    </FlexWidget>
  );
}

export function Bar({ share, height, color = LOOK.bar, track = LOOK.track }: { share: number; height: number; color?: `#${string}`; track?: `#${string}` }) {
  const full = Math.round(Math.min(1, Math.max(0, share)) * 100);
  return (
    <FlexWidget style={{ width: 'match_parent', height, borderRadius: height / 2, backgroundColor: track, flexDirection: 'row' }}>
      {full > 0 ? <FlexWidget style={{ flex: Math.max(6, full), height, borderRadius: height / 2, backgroundColor: color }} /> : null}
      {full < 100 ? <FlexWidget style={{ flex: Math.max(1, 100 - full), height }} /> : null}
    </FlexWidget>
  );
}

/** How far a button stands up. */
const EDGE = 4;

/** A lime button that stands on its edge, like the ones in the app. */
export function Push({ uri, width, height, children }: { uri: string; width: number; height: number; children: React.ReactNode }) {
  const round = Math.min(18, height / 2.6);
  return (
    <OverlapWidget {...open(uri)} style={{ width, height }}>
      <FlexWidget style={{ width, height, borderRadius: round, backgroundColor: '#0C4A4A' }} />
      <FlexWidget style={{ width, height: height - EDGE, borderRadius: round, borderWidth: 2, borderColor: LOOK.ink, backgroundColor: LOOK.lime, flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
        {children}
      </FlexWidget>
    </OverlapWidget>
  );
}
