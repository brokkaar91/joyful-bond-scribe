import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Icon,
  PrimaryButton,
  ScreenBackground,
  TextButton,
  UsageAccessNotice,
  useNeedsUsageAccess,
} from '@/components';
import { useShareCard } from '@/components/ShareCard';
import { WeekReportCard, WeekReportTiles, type ShareGame } from '@/components/WeekReport';
import { APP_NAME } from '@/config/brand';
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

  const { share, making, layer } = useShareCard();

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
          onPress={() => void share(<WeekReportCard story={story} game={game} />, summaryText(story), tr('Share your week'))}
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

      {layer}
    </ScreenBackground>
  );
}

/** The week as text, when an image cannot be made. */
function summaryText(story: WeekStory): string {
  const lines = [
    story.wonBack > 0
      ? tr('I won back {time} this week with {app}.', { time: formatDuration(story.wonBack), app: APP_NAME })
      : tr('My week with {app}: {n} a day.', { n: formatDuration(story.avg), app: APP_NAME }),
    shareUrl(),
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
});
