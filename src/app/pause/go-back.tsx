import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, AppName, GlassButton, Icon, ScreenBackground, StrictShield, useMotionOn } from '@/components';
import { appName } from '@/lib/appName';
import { leavePause } from '@/services/foregroundWatcher';
import { useAppIcons } from '@/store/icons';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * The end of the pause on an iPhone, for an app ScreenLimit cannot open by
 * itself: iOS only lets one app open another by a link we know
 * (src/data/iphoneApps.ts). The shield is off by now, so this shows the way
 * back. Android never comes here.
 */
export default function GoBack() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const { package: pkg = '' } = useLocalSearchParams<{ package?: string }>();
  const labels = useAppIcons((s) => s.labels);
  const app = appName(pkg, labels[pkg]);

  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg }]}>
        <View style={styles.top}>
          <AppIcon packageName={pkg} label={app} size={40} />
          <AppName packageName={pkg} label={app} numberOfLines={1} style={[t.bodyMedium, { flex: 1, color: c.textSecondary }]} />
          <Text style={[t.caption, { color: c.textMuted }]}>ScreenLimit</Text>
        </View>
        <View style={styles.middle}>
          <StrictShield tone="mint" size={110}>
            <Icon name="check" size={46} color="#6EE7B7" strokeWidth={2.6} />
          </StrictShield>
          <Text accessibilityRole="header" style={[t.display, styles.center, { fontSize: 30, lineHeight: 34, color: c.textPrimary }]}>
            {tr('You can go back now.')}
          </Text>
          <Text style={[t.body, styles.center, { color: c.textSecondary }]}>
            {tr('{app} is open for you. Swipe right along the bottom edge of your screen, or open it from your home screen.', { app })}
          </Text>
        </View>
        <SwipeHint />
        <GlassButton label={tr('Go to Today')} onPress={() => void leavePause('home')} />
        <View style={{ height: insets.bottom + space.base }} />
      </ScrollView>
    </ScreenBackground>
  );
}

const DOT = 36;

/** A finger that slides along the bottom of the screen, the way back to the last app. */
function SwipeHint() {
  const { c } = useTheme();
  const moves = useMotionOn();
  const [room, setRoom] = useState(0);
  const p = useSharedValue(moves ? 0 : 0.5);

  useEffect(() => {
    p.value = moves ? withRepeat(withDelay(700, withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.cubic) })), -1) : 0.5;
  }, [moves, p]);

  const slide = useAnimatedStyle(() => ({
    opacity: moves ? Math.min(1, 6 * Math.min(p.value + 0.1, 1 - p.value)) : 1,
    transform: [{ translateX: p.value * room }],
  }));

  return (
    <View
      accessibilityElementsHidden
      onLayout={(e: LayoutChangeEvent) => setRoom(e.nativeEvent.layout.width - DOT)}
      style={[styles.track, { borderColor: c.glassBorder, backgroundColor: c.glassSoft }]}
    >
      <Animated.View style={[styles.dot, { backgroundColor: c.accent }, slide]}>
        <Icon name="chev" size={20} color={c.textOnAccent} strokeWidth={2.6} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.lg },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  middle: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.base },
  center: { textAlign: 'center' },
  track: { height: DOT + 2, borderRadius: DOT, borderWidth: 1, alignSelf: 'center', width: 180 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: 'center', justifyContent: 'center' },
});
