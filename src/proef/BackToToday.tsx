import React from 'react';
import { Pressable } from 'react-native';
import { router } from 'expo-router';

import { Icon } from '@/components';
import { tr } from '@/i18n';
import { useVersion } from '@/store/trial';
import { MIN_TOUCH, useTheme } from '@/theme';

/** Version Eenvoudig has no tab bar, so the screens it borrows from the tabs get a way back. */
export default function BackToToday() {
  const { c } = useTheme();
  if (useVersion() !== 'simple') return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr('Back to Today')}
      onPress={() => router.navigate('/today')}
      style={{ width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 1, borderColor: c.glassBorder, backgroundColor: c.glass, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name="back" size={20} color={c.textPrimary} />
    </Pressable>
  );
}
