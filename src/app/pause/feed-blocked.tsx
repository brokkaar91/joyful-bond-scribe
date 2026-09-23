import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { Figure8Mark, GlassButton, PrimaryButton, ScreenBackground } from '@/components';
import { knownLabel } from '@/data/apps';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { pauseScreenClosed } from '@/services/foregroundWatcher';
import { space, useTheme } from '@/theme';

const VIEW_LABELS: Record<string, string> = {
  reels: 'Reels',
  shorts: 'Shorts',
  explore: 'Explore',
  'for-you': 'the For You feed',
  'home-feed': 'the home feed',
};

/**
 * F1 — the friendly overlay the Feed filter shows.
 *
 * The user asked us to hide the endless surfaces of an app they otherwise want
 * to keep. We navigate them back out; messages, search and profiles are
 * untouched. We never tap or type on their behalf (CLAUDE.md rule 2).
 */
export default function FeedBlockedScreen() {
  const { c, t } = useTheme();
  const params = useLocalSearchParams<{ package?: string; view?: string }>();

  const appLabel = params.package ? (knownLabel(params.package) ?? 'this app') : 'this app';
  const viewLabel = VIEW_LABELS[params.view ?? ''] ?? 'that feed';

  // Send the user back out of the feed as soon as the overlay is up.
  useEffect(() => {
    const id = setTimeout(() => void PauseLoopNative.goHome(), 2500);
    return () => clearTimeout(id);
  }, []);

  async function close() {
    pauseScreenClosed();
    await PauseLoopNative.closePause();
    router.dismissAll();
  }

  return (
    <ScreenBackground>
      <View style={styles.content}>
        <Figure8Mark size={64} id="feed" />
        <Text style={[t.display, styles.centered, { color: c.textPrimary }]}>
          You switched {viewLabel} off.
        </Text>
        <Text style={[t.body, styles.centered, { color: c.textSecondary }]}>
          The rest of {appLabel} still works — messages, search and profiles. You can change this in
          Settings → Feed filter.
        </Text>
        <PrimaryButton label="Back to home" onPress={() => void PauseLoopNative.goHome()} />
        <GlassButton label="Let me carry on" onPress={() => void close()} />
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, justifyContent: 'center', gap: space.base, paddingHorizontal: space.lg },
  centered: { textAlign: 'center' },
});
