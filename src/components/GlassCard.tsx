import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { radius, space, useTheme } from '@/theme';

/**
 * The glass card from the design system: white 72 %, 1px white-90 % border,
 * soft plum shadow. React Native has no backdrop blur on Android, so the fill
 * is opaque enough to keep text at WCAG AA over the gradient background.
 */
export default function GlassCard({
  children,
  style,
  padded = true,
  ...rest
}: ViewProps & { padded?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View
      {...rest}
      style={[
        styles.card,
        {
          backgroundColor: c.glass,
          borderColor: c.glassBorder,
          shadowColor: c.shadow,
          padding: padded ? space.lg : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    shadowOpacity: 1,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 10 },
    elevation: 3,
  },
});
