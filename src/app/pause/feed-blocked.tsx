import React, { useEffect } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, GlassButton, Icon, PrimaryButton, ScreenBackground } from '@/components';
import { knownLabel } from '@/data/apps';
import { allowFeedFor, leavePause } from '@/services/foregroundWatcher';
import { useAppIcons } from '@/store/icons';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

const viewLabel = (view: string): string | undefined =>
  ({
    reels: 'Reels',
    shorts: 'Shorts',
    explore: tr('Explore'),
    'for-you': tr('the For You feed'),
    'home-feed': tr('the home feed'),
  })[view];

/**
 * F1 — the friendly overlay the Feed filter shows.
 *
 * The user asked us to hide the endless surfaces of an app they otherwise want
 * to keep. We navigate them back out; messages, search and profiles are
 * untouched. We never tap or type on their behalf (CLAUDE.md rule 2).
 */
export default function FeedBlockedScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ package?: string; view?: string }>();
  const labels = useAppIcons((s) => s.labels);

  const pkg = params.package ?? '';
  const appLabel = labels[pkg] ?? knownLabel(pkg) ?? tr('this app');
  const view = viewLabel(params.view ?? '') ?? tr('that feed');

  // No timer that sends people away on its own: the screen already covers the
  // feed, and a countdown is hard to read in time (WCAG 2.2.1). Back does the
  // same as "Back to home".
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void leavePause('home');
      return true;
    });
    return () => sub.remove();
  }, []);

  async function carryOn() {
    // Otherwise the next content change on the same feed shows this again.
    if (pkg) allowFeedFor(pkg);
    await leavePause('app');
  }

  return (
    <ScreenBackground>
      <View style={[styles.content, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl }]}>
        <View style={styles.top}>
          {pkg ? <AppIcon packageName={pkg} label={appLabel} size={28} /> : null}
          <Text style={[t.caption, { fontSize: 14, fontWeight: '600', color: c.textSecondary }]}>
            {labels[pkg] ?? knownLabel(pkg) ? tr('{app} · Feed filter', { app: appLabel }) : tr('Feed filter')}
          </Text>
        </View>
        <View style={styles.middle}>
          <View style={[styles.tile, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]}>
            <Icon name="filter" size={30} color={c.accent} strokeWidth={2.2} />
          </View>
          <Text accessibilityRole="header" style={[t.display, { fontSize: 34, lineHeight: 38, color: c.textPrimary }]}>
            {tr('You switched {view} off.', { view })}
          </Text>
          <Text style={[t.body, { color: '#C9D0E0' }]}>
            {tr('The rest of {app} still works — messages, search and profiles.', { app: appLabel })}
          </Text>
        </View>
        <PrimaryButton label={tr('Back to home')} onPress={() => void leavePause('home')} />
        <GlassButton label={tr('Show {view} for 10 minutes', { view })} onPress={() => void carryOn()} />
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, gap: space.md, paddingHorizontal: space.xl },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  middle: { flex: 1, justifyContent: 'center', gap: space.lg },
  tile: { width: 64, height: 64, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
