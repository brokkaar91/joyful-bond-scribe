import React, { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { useTheme } from '@/theme';

/** One short line at the bottom that says what just happened. `say` is an object, so the same words can come twice. */
export default function Toast({ say, bottom, onGone }: { say: { text: string } | null; bottom: number; onGone: () => void }) {
  const { t, reducedMotion } = useTheme();
  useEffect(() => {
    if (!say) return;
    const timer = setTimeout(onGone, 3400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [say]);
  if (!say) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      {...(reducedMotion ? {} : { entering: FadeInDown.duration(200), exiting: FadeOut.duration(200) })}
      style={[styles.toast, { bottom }]}
    >
      <Text style={[t.heading, { fontSize: 15, textAlign: 'center', color: '#0B1020' }]}>{say.text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: { position: 'absolute', left: 20, right: 20, paddingVertical: 13, paddingHorizontal: 17, borderRadius: 18, backgroundColor: '#F3F6FF', elevation: 6 },
});
