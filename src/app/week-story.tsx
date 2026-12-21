import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

import { Icon, PrimaryButton, ScreenBackground, TextButton, useNeedsUsageAccess, UsageAccessNotice } from '@/components';
import { WeekReportCard, WeekReportTiles } from '@/components/WeekReport';
import { PREMIUM_PREVIEW } from '@/config/billing';
import { APP_DOWNLOAD_URL } from '@/config/contact';
import { shareUrl } from '@/lib/feedback';
import { durationLabel as formatDuration } from '@/lib/slider';
import { formatWeekRange } from '@/lib/week';
import { keyStart, type WeekStory } from '@/lib/weekStory';
import { exampleWeekStory, loadWeekStory } from '@/services/weekStory';
import { useAppIcons } from '@/store/icons';
import { usePremium } from '@/store/premium';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/** The shared image: 9:16, drawn at this size and saved at 1080 × 1920. */
const CARD_W = 360;
const CARD_H = 640;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** A share image that fails to draw must not take the app down: the text is shared instead. */
class ShareBoundary extends React.Component<{ onError: () => void; children: React.ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    this.props.onError();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Your week on one screen (Geoff, 2026-12-07: WR2A, in place of the ten-screen
 * story). Free users see the top of it and the rest with Premium (Geoff,
 * 2026-12-12). Share (Premium) makes one 9:16 image with totals only.
 */
export default function WeekReportScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const { demo, card } = useLocalSearchParams<{ demo?: string; card?: string }>();
  const entitled = usePremium((s) => s.entitled);
  const needsUsage = useNeedsUsageAccess();
  const labels = useAppIcons((s) => s.labels);
  const [story, setStory] = useState<WeekStory | null>(demo ? exampleWeekStory() : null);
  // Reading the week can fail (Android's usage log, the database); then say so
  // instead of "Reading your week…" for ever. `attempt` reads it again.
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [making, setMaking] = useState(false);
  const cardFailed = useRef(false);
  const cardRef = useRef<View>(null);
  const { width: winW, height: winH } = useWindowDimensions();

  useEffect(() => {
    if (demo) return;
    // Free users read their week too and see the top of it (`teaser`).
    if (needsUsage) return;
    setFailed(false);
    void loadWeekStory()
      .then(setStory)
      .catch(() => {
        setStory(null);
        setFailed(true);
      });
  }, [demo, needsUsage, attempt]);

  /** Free: the headline and your top app, then the rest behind Premium (Geoff, 2026-12-12). */
  const teaser = !demo && !entitled && !PREMIUM_PREVIEW;

  /**
   * Draw the image on screen, save it and open Android's share sheet. It is
   * drawn in view, not off screen: capturing a view off screen closed the app
   * on Android (Geoff, 2026-10-04).
   */
  async function share(): Promise<void> {
    if (!story || making) return;
    if (Platform.OS === 'web') {
      await shareText(story);
      return;
    }
    cardFailed.current = false;
    setMaking(true);
    try {
      // Two frames and a little more: laid out and painted before the capture.
      await nextFrame();
      await nextFrame();
      await wait(150);
      if (cardFailed.current || !cardRef.current) throw new Error('image not drawn');
      const uri = await captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile', width: 1080, height: 1920 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: tr('Share your week') });
      } else {
        await shareText(story);
      }
    } catch {
      await shareText(story);
    } finally {
      setMaking(false);
    }
  }

  if (needsUsage && !demo) {
    return (
      <ScreenBackground>
        <View style={[styles.pad, { paddingTop: insets.top + space.xl }]}>
          <UsageAccessNotice what={tr('your week')} />
          <TextButton label={tr('Close')} onPress={() => router.back()} />
        </View>
      </ScreenBackground>
    );
  }

  if (failed && !story) {
    return (
      <ScreenBackground>
        <View style={[styles.fill, styles.pad, styles.center]}>
          <Text style={[t.body, { color: c.textPrimary, textAlign: 'center' }]}>{tr('Your week could not be read just now.')}</Text>
          <PrimaryButton label={tr('Try again')} onPress={() => setAttempt((n) => n + 1)} />
          <TextButton label={tr('Close')} onPress={() => router.back()} />
        </View>
      </ScreenBackground>
    );
  }

  if (!story) {
    return (
      <ScreenBackground>
        <View style={[styles.fill, styles.center]}>
          <ActivityIndicator color={c.accent} />
          <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Reading your week…')}</Text>
        </View>
      </ScreenBackground>
    );
  }

  // Previews only: the shared image as it will look (?demo=1&card=1).
  if (demo && card) {
    return (
      <View style={[styles.fill, styles.center, { backgroundColor: '#03050A' }]}>
        <WeekReportCard story={story} />
      </View>
    );
  }

  const range = formatWeekRange(new Date(keyStart(story.range.first)));
  const scale = Math.min(1, (winW - 32) / CARD_W, (winH - insets.top - insets.bottom - 96) / CARD_H);

  return (
    <ScreenBackground>
      <View style={[styles.head, { paddingTop: insets.top + space.sm }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('Close')}
          onPress={() => router.back()}
          style={[styles.round, { backgroundColor: c.glass, borderColor: c.glassBorder }]}
        >
          <Icon name="back" size={20} color={c.textPrimary} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={[t.title, { fontSize: 22, lineHeight: 26, color: c.textPrimary }]}>{tr('Your week')}</Text>
          <Text numberOfLines={1} style={[t.caption, { color: c.textSecondary }]}>{range}</Text>
        </View>
        {teaser ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityHint={tr('Only totals are shared: never which apps.')}
            disabled={making}
            onPress={() => void share()}
            style={({ pressed }) => [styles.share, { backgroundColor: c.accent, opacity: pressed || making ? 0.8 : 1 }]}
          >
            <Icon name="share" size={16} color={c.textOnAccent} />
            <Text style={[t.button, { fontSize: 14, color: c.textOnAccent }]}>{tr('Share')}</Text>
          </Pressable>
        )}
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}>
        <WeekReportTiles story={story} labels={labels} teaser={teaser} />
        {teaser ? (
          <View style={[styles.locked, { backgroundColor: c.glass, borderColor: c.glassBorder }]}>
            <View style={[styles.lockIcon, { backgroundColor: c.violetTint }]}>
              <Icon name="lock" size={20} color={c.violetText} />
            </View>
            <Text style={[t.title, { fontSize: 18, lineHeight: 24, color: c.textPrimary, textAlign: 'center' }]}>{tr('There is more in your week')}</Text>
            <Text style={[t.body, { fontSize: 14, lineHeight: 20, color: c.textSecondary, textAlign: 'center' }]}>
              {tr('Where all your time went, how often you picked up your phone, your hardest hour, the pauses after which you did something else, and how your weeks are changing.')}
            </Text>
            <PrimaryButton
              label={tr('See your full week with Premium')}
              onPress={() => router.push({ pathname: '/paywall', params: { source: 'feature', feature: 'report' } })}
            />
          </View>
        ) : null}
        <Text style={[t.caption, { color: c.textMuted }]}>
          {tr('Measured on this phone from Android’s screen-time log. The image you share shows totals only, never which apps.')}
        </Text>
      </ScrollView>

      {/* The image being shared, in view at a fixed 9:16 (scaled down to fit; the image is not). */}
      {making ? (
        <View style={[StyleSheet.absoluteFill, styles.center, styles.making]} pointerEvents="none">
          <View style={{ transform: [{ scale }] }}>
            <View ref={cardRef} collapsable={false}>
              <ShareBoundary onError={() => (cardFailed.current = true)}>
                <WeekReportCard story={story} />
              </ShareBoundary>
            </View>
          </View>
          <Text style={[t.caption, { color: 'rgba(243,246,255,0.75)' }]}>{tr('Making your image…')}</Text>
        </View>
      ) : null}
    </ScreenBackground>
  );
}

/** The week as text, when an image cannot be made. Never throws: sharing is optional. */
async function shareText(story: WeekStory): Promise<void> {
  await Share.share({ message: summaryText(story) }).catch(() => undefined);
}

function summaryText(story: WeekStory): string {
  const lines = [
    story.wonBack > 0
      ? tr('I won back {time} this week with ScreenLimit.', { time: formatDuration(story.wonBack) })
      : tr('My week with ScreenLimit: {n} a day.', { n: formatDuration(story.avg) }),
    // The Play listing once it is linked (src/config/contact.ts), the website until then.
    APP_DOWNLOAD_URL || shareUrl(),
  ];
  return lines.filter(Boolean).join('\n');
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pad: { paddingHorizontal: space.lg, gap: space.md },
  center: { alignItems: 'center', justifyContent: 'center', gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.base, paddingBottom: space.md },
  round: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  share: { minHeight: 48, paddingHorizontal: space.base, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 6 },
  content: { paddingHorizontal: space.base, gap: space.md },
  making: { gap: space.md, backgroundColor: '#03050A' },
  locked: { padding: space.lg, borderRadius: 20, borderWidth: 1, gap: space.md, alignItems: 'center' },
  lockIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
