import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/theme';

/** One cloud, 120 wide and 44 high. */
const CLOUD = 'M14 44C4 44 0 38 0 32C0 24 7 19 15 20C17 9 27 2 38 4C44 5 49 8 52 13C57 8 66 7 73 11C78 14 81 18 82 23C92 20 104 24 108 32C116 33 120 37 120 40C120 43 117 44 113 44Z';
const STARS = [[34, 70, 1.6], [92, 28, 1.2], [150, 96, 1.4], [214, 40, 1.8], [268, 84, 1.2], [322, 30, 1.5], [360, 112, 1.6], [120, 150, 1.1], [300, 168, 1.2]] as const;

/**
 * Behind every screen (docs/TURTLE.md): the beach by day, with two clouds at the
 * top, and the sea at night, with the light from far above.
 */
export default function ScreenBackground({ children, plain = false, high = false }: { children: React.ReactNode; /** Without the clouds, where a scene of its own is drawn. */ plain?: boolean; /** The clouds behind the top row, where words begin right under it. */ high?: boolean }) {
  const { c, isNight } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      {plain ? null : (
        <Svg width="100%" height={200} viewBox="0 0 390 200" preserveAspectRatio="xMidYMin slice" style={styles.top} pointerEvents="none">
          {isNight ? (
            STARS.map(([x, y, r]) => <Circle key={x} cx={x} cy={y} r={r} fill={c.textMuted} opacity={0.6} />)
          ) : (
            <>
              <Path d={CLOUD} transform={high ? 'translate(-30 26) scale(1.05)' : 'translate(-34 92) scale(1.05)'} fill={c.cloud} />
              <Path d={CLOUD} transform={high ? 'translate(286 34) scale(1.1)' : 'translate(300 104) scale(1.1)'} fill={c.cloud} />
            </>
          )}
        </Svg>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 }, top: { position: 'absolute', top: 0, left: 0, right: 0 } });
