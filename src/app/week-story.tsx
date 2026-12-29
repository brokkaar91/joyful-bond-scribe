import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

import {
  Icon,
  PrimaryButton,
  ScreenBackground,
  TextButton,
  UsageAccessNotice,
  useNeedsUsageAccess,
} from '@/components';
import { WeekReportCard, WeekReportTiles, type ShareGame } from '@/components/WeekReport';
import { APP_NAME } from '@/config/brand';
import { APP_DOWNLOAD_URL } from '@/config/contact';
import { placeWord, rankName, shellsWord } from '@/game/words';
import { usePlay } from '@/game/usePlay';
import { shareUrl } from '@/lib/feedback';
import { durationLabel as formatDuration } from '@/lib/slider';
import { formatWeekRange } from '@/lib/week';
import { keyStart, type WeekStory } from '@/lib/weekStory';
import { exampleWeekStory, loadWeekStory } from '@/services/weekStory';
import { useAppIcons } from '@/store/icons';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';
import { Turtle } from '@/turtle';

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
 * story). Whole for everyone since 2026-12-25: about the free app, or about all
 * apps with Premium. Share makes one 9:16 image with totals only.
 */
export default function WeekReportScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const { demo, card } = useLocalSearchParams<{ demo?: string; card?: string }>();
  const needsUsage = useNeedsUsageAccess();
  const labels = useAppIcons((s) => s.labels);
  const play = usePlay();
  // The race of a week that is over; in the first week there is none yet.
  const race = play?.game.races[play.game.races.length - 1] ?? null;
  const game: ShareGame | null = play && { rank: rankName(play.rank.id), shells: shellsWord(play.shells), place: race ? tr('{place} in the race', { place: placeWord(race.place) }) : null };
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
    if (needsUsage) return;
    setFailed(false);
    void loadWeekStory()
      .then(setStory)
      .catch(() => {
        setStory(null);
        setFailed(true);
      });
  }, [demo, needsUsage, attempt]);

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
          <Turtle pose="read" height={150} move="idle" />
          <ActivityIndicator color={c.accent} />
          <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Reading your week…')}</Text>
        </View>
      </ScreenBackground>
    );
  }

  // Previews only: the shared image as it will look (?demo=1&card=1).
  if (demo && card) {
    return (
      <View style={[styles.fill, styles.center, { backgroundColor: c.bg }]}>
        <WeekReportCard story={story} game={game} />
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
          <Icon name="back" size={20} color={c.textPrimary} strokeWidth={2.6} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>{tr('Your week')}</Text>
          <Text numberOfLines={1} style={[t.caption, { color: c.textSecondary }]}>{range}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityHint={tr('Only totals are shared: never which apps.')}
          disabled={making}
          onPress={() => void share()}
          style={({ pressed }) => [styles.share, { backgroundColor: c.lime, borderColor: c.ink, borderBottomColor: c.limeEdge, opacity: pressed || making ? 0.8 : 1 }]}
        >
          <Icon name="share" size={18} color={c.textOnAccent} strokeWidth={2.4} />
          <Text style={[t.button, { fontSize: 16, lineHeight: 21, color: c.textOnAccent }]}>{tr('Share')}</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}>
        <WeekReportTiles story={story} labels={labels} />
        <Text style={[t.caption, { color: c.textMuted }]}>
          {tr('Measured on this phone from Android’s screen-time log.')}
          {` ${tr('The image you share shows totals only, never which apps.')}`}
        </Text>
      </ScrollView>

      {/* The image being shared, in view at a fixed 9:16 (scaled down to fit; the image is not). */}
      {making ? (
        <View style={[StyleSheet.absoluteFill, styles.center, styles.making]} pointerEvents="none">
          <View style={{ transform: [{ scale }] }}>
            <View ref={cardRef} collapsable={false}>
              <ShareBoundary onError={() => (cardFailed.current = true)}>
                <WeekReportCard story={story} game={game} />
              </ShareBoundary>
            </View>
          </View>
          <Text style={[t.caption, { color: '#DCE8F0' }]}>{tr('Making your image…')}</Text>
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
      ? tr('I won back {time} this week with {app}.', { time: formatDuration(story.wonBack), app: APP_NAME })
      : tr('My week with {app}: {n} a day.', { n: formatDuration(story.avg), app: APP_NAME }),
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
  round: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderBottomWidth: 4, alignItems: 'center', justifyContent: 'center' },
  share: { minHeight: 50, paddingHorizontal: space.base, borderRadius: 18, borderWidth: 2, borderBottomWidth: 5, flexDirection: 'row', alignItems: 'center', gap: 6 },
  content: { paddingHorizontal: space.base, gap: space.md },
  making: { gap: space.md, backgroundColor: '#0A1C30' },
});
