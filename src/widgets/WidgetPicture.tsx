import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { WidgetPreview } from 'react-native-android-widget';

import type { ScreenTimeStyle } from './ScreenTimeWidget';
import { renderScreenTimeWidget } from './screenTimeState';
import { onTimeLeftChange, renderTimeLeftWidget } from './timeLeftState';

/**
 * The widgets inside Turtle Mode itself, drawn by the same code and with the
 * same numbers as on the home screen, so they are never a promise that looks
 * different. Only to look at: the texts around it say what it does.
 */
function Picture({ draw, width, height }: { draw: () => Promise<React.JSX.Element>; width: number; height: number }) {
  const [picture, setPicture] = useState<React.JSX.Element | null>(null);

  useEffect(() => {
    let gone = false;
    const again = () => {
      void draw()
        .then((p) => {
          if (!gone) setPicture(p);
        })
        .catch(() => undefined);
    };
    again();
    const stop = onTimeLeftChange(again);
    return () => {
      gone = true;
      stop();
    };
  }, [draw]);

  const render = useCallback(() => picture ?? <></>, [picture]);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      {picture ? <WidgetPreview renderWidget={render} width={width} height={height} /> : null}
    </View>
  );
}

/** The agreements: one row, as it is placed. With a `height` for two rows it shows what it looks like made higher. */
export function TimeLeftPicture({ width, height = 84 }: { width: number; height?: number }) {
  const draw = useCallback(() => renderTimeLeftWidget(width, height), [width, height]);
  return <Picture draw={draw} width={width} height={height} />;
}

/** The phone's total screen time, in the look that was chosen. */
export function ScreenTimePicture({ width, look }: { width: number; look: ScreenTimeStyle }) {
  const wide = look === 'week';
  const size = wide ? width : Math.min(width, 160);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `look` is read from the stored choice; it is here to draw again.
  const draw = useCallback(() => renderScreenTimeWidget(size), [size, look]);
  return <Picture draw={draw} width={size} height={wide ? 164 : 170} />;
}
