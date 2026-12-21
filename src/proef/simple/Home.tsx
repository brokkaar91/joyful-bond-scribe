import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, ScreenBackground } from '@/components';
import { tr } from '@/i18n';
import { space, useTheme } from '@/theme';

/** Version Eenvoudig (docs/PROEF.md §3): the one screen. An empty shell for now. */
export default function SimpleHome() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: insets.top + space.base, gap: space.base }}>
        <View style={styles.top}>
          <Text accessibilityRole="header" style={[t.display, { flex: 1, color: c.textPrimary }]}>{tr('Today')}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Settings')} onPress={() => router.navigate('/more')} style={styles.gear}>
            <Icon name="gear" size={24} color={c.textPrimary} />
          </Pressable>
        </View>
        <Text style={[t.body, { color: c.textSecondary }]}>{tr('This version is being built.')}</Text>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center' },
  gear: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
