import React from 'react';
import { Pressable, Text } from 'react-native';

import { tr } from '@/i18n';
import { useTheme } from '@/theme';

/** The third, quiet choice on a pause (docs/PROEF.md §5): this app is closed until 06:00. */
export default function NotTodayButton({ onPress }: { onPress: () => void }) {
  const { c, t } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}
    >
      <Text style={[t.button, { fontSize: 15, color: c.violetText }]}>{tr('Not today anymore')}</Text>
    </Pressable>
  );
}
