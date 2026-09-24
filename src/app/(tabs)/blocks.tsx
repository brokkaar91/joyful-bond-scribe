import React from 'react';
import { Text } from 'react-native';

import { ScreenBackground } from '@/components';
import { useTheme } from '@/theme';

/** Blocks (v2): replaced in the next step. */
export default function Blocks() {
  const { c, t } = useTheme();
  return (
    <ScreenBackground>
      <Text style={[t.title, { color: c.textPrimary, padding: 24 }]}>Blocks</Text>
    </ScreenBackground>
  );
}
