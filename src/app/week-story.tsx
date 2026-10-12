import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Modal, Platform, Pressable, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

import { Icon, PrimaryButton, TextButton, useNeedsUsageAccess, UsageAccessNotice } from '@/components';
import { ShareFooter, ShareHeader, SlideBackground, SlideBody, SummaryBody, spentList } from '@/components/WeekStorySlides';
import { PREMIUM_PREVIEW } from '@/config/billing';
import { APP_DOWNLOAD_URL } from '@/config/contact';
import { durationLabel as formatDuration } from '@/lib/slider';
import { shareUrl } from '@/lib/feedback';
import { formatWeekRange } from '@/lib/week';
import { keyStart, type SpentOn, type StoryScreenId, type WeekStory } from '@/lib/weekStory';
import { exampleWeekStory, loadWeekStory, saveSpentOn } from '@/services/weekStory';
import { usePremium } from '@/store/premium';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/** How long a screen stays before the next one. */
const SCREEN_MS = 6500;
/** The share menu's slide-out, before anything is drawn for the image. */
const MODAL_CLOSE_MS = 350;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** A share card that fails to draw must not take the app down: the text is shared instead. */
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
/** The shared images: 9:16, drawn at this size and saved at 1080 × 1920. */
const CARD_W = 360;
const CARD_H = 640;

type Target = { kind: 'slide'; id: StoryScreenId } | { kind: 'summary' };

/**
 * The weekly story (Geoff, 2026-10-03: WS1–WS10). Up to ten screens with the
 * most valuable things about the week. Tap right for the next, left for the
 * previous; hold to pause. Each screen can be shared as an image, and at the
 * end the whole week: as one image, or every screen in turn. Shared images
 * show totals only — never app names.
 */
export default function WeekStoryScreen() {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  const { demo, card } = useLocalSearchParams<{ demo?: string; card?: string }>();
  const entitled = usePremium((s) => s.entitled);
  const needsUsage = useNeedsUsageAccess();
  const [story, setStory] = useState<WeekStory | null>(demo ? exampleWeekStory() : null);
  const [index, setIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [sequence, setSequence] = useState<number | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [busy, setBusy] = useState(false);
  // Reading the week can fail (Android's usage log, the database); then say so
  // instead of "Reading your week…" for ever. `attempt` reads it again.
  const [failed, setFailed] = useState(false);
  const cardFailed = useRef(false);
  const { width: winW, height: winH } = useWindowDimensions();
  const [attempt, setAttempt] = useState(0);
  const cardRef = useRef<View>(null);
  const progress = useRef(new Animated.Value(0)).current;
  const holding = useRef(false);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
  }, []);

  useEffect(() => {
    if (demo) return;
    if (!entitled && !PREMIUM_PREVIEW) {
      // The paywall takes this screen's place. (Pushing it and then going back
      // closed the paywall again and left "Reading your week…" for ever.)
      router.replace({ pathname: '/paywall', params: { source: 'feature', feature: 'report' } });
      return;
    }
    if (needsUsage) return;
    setFailed(false);
    void loadWeekStory()
      .then(setStory)
      .catch(() => {
        setStory(null);
        setFailed(true);
      });
  }, [demo, entitled, needsUsage, attempt]);

  const screens = story?.screens ?? [];
  const id = screens[index];
  const last = index >= screens.length - 1;

  const next = useCallback(() => setIndex((i) => Math.min(i + 1, screens.length - 1)), [screens.length]);
  const back = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);

  // Each screen fills its bar and moves on by itself, unless motion is reduced
  // or it is the last one; holding a finger on it pauses.
  const run = useCallback(
    (from: number) => {
      progress.setValue(from);
      if (reduceMotion || last || sheet || busy) return;
      Animated.timing(progress, { toValue: 1, duration: SCREEN_MS * (1 - from), useNativeDriver: false }).start(({ finished }) => {
        if (finished && !holding.current) next();
      });
    },
    [last, next, progress, reduceMotion, sheet, busy],
  );

  useEffect(() => {
    run(0);
    return () => progress.stopAnimation();
  }, [index, run, progress]);

  function hold() {
    holding.current = true;
    progress.stopAnimation();
  }

  function release() {
    holding.current = false;
    progress.stopAnimation((v) => run(v));
  }

  async function toggleSpent(s: SpentOn) {
    if (!story) return;
    const list = story.spentOn.includes(s) ? story.spentOn.filter((x) => x !== s) : [...story.spentOn, s];
    setStory({ ...story, spentOn: list });
    if (!demo) await saveSpentOn(story.range.first, list);
  }

  /**
   * Draw the card on screen, save it as an image and open Android's share
   * sheet. The share menu (a Modal) is closed first and the card is drawn in
   * view, not off screen: capturing a view off screen, under an open Modal,
   * closed the app on Android (Geoff, 2026-10-04, "One image").
   */
  async function shareCard(next: Target): Promise<void> {
    if (!story || busy) return;
    if (Platform.OS === 'web') {
      await shareText(story);
      return;
    }
    setBusy(true);
    if (sheet) {
      setSheet(false);
      await wait(MODAL_CLOSE_MS);
    }
    cardFailed.current = false;
    setTarget(next);
    try {
      // Two frames and a little more: laid out and painted before the capture.
      await nextFrame();
      await nextFrame();
      await wait(150);
      if (cardFailed.current || !cardRef.current) throw new Error('card not drawn');
      const uri = await captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile', width: 1080, height: 1920 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: tr('Share your week') });
      } else {
        await shareText(story);
      }
    } catch {
      await shareText(story);
    } finally {
      setBusy(false);
      setTarget(null);
    }
  }

  if (needsUsage && !demo) {
    return (
      <View style={[styles.fill, styles.pad, { paddingTop: insets.top + space.xl, backgroundColor: '#0B1D2E' }]}>
        <UsageAccessNotice what={tr('your week')} />
        <TextButton label={tr('Close')} onPress={() => router.back()} />
      </View>
    );
  }

  if (failed && !story) {
    return (
      <View style={[styles.fill, styles.pad, styles.centerAll, { backgroundColor: '#0B1D2E' }]}>
        <Text style={[t.body, { color: '#F3F6FF', textAlign: 'center' }]}>{tr('Your week could not be read just now.')}</Text>
        <PrimaryButton label={tr('Try again')} onPress={() => setAttempt((n) => n + 1)} />
        <TextButton label={tr('Close')} onPress={() => router.back()} />
      </View>
    );
  }

  if (!story || !id) {
    return (
      <View style={[styles.fill, styles.centerAll, { backgroundColor: '#0B1D2E' }]}>
        <ActivityIndicator color="#6EE7B7" />
        <Text style={[t.caption, { color: 'rgba(243,246,255,0.7)' }]}>{tr('Reading your week…')}</Text>
      </View>
    );
  }

  const range = formatWeekRange(new Date(keyStart(story.range.first)));

  // Previews only: show a shared image as it will look (?demo=1&card=summary or a screen id).
  if (demo && card) {
    const shown: Target = card === 'summary' ? { kind: 'summary' } : { kind: 'slide', id: card as StoryScreenId };
    return (
      <View style={[styles.fill, styles.centerAll, { backgroundColor: '#03050A' }]}>
        <ShareCard story={story} target={shown} />
      </View>
    );
  }

  return (
    <View style={styles.fill}>
      <SlideBackground id={id} />
      <View style={[styles.fill, styles.pad, { paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + space.md }]}>
        <View style={styles.bars} accessibilityRole="progressbar" accessibilityLabel={tr('Screen {n} of {total}', { n: index + 1, total: screens.length })}>
          {screens.map((s, i) => (
            <View key={s} style={styles.bar}>
              <Animated.View
                style={[
                  styles.barFill,
                  {
                    width:
                      i < index ? '100%' : i > index ? '0%' : progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                  },
                ]}
              />
            </View>
          ))}
        </View>
        <View style={styles.head}>
          <Text style={[t.display, { fontSize: 15, color: '#F3F6FF' }]}>{tr('Your week')}</Text>
          <Text numberOfLines={1} style={[t.caption, { flex: 1, color: 'rgba(243,246,255,0.7)' }]}>{range}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Close')} onPress={() => router.back()} hitSlop={8} style={styles.close}>
            <Icon name="close" size={20} color="#F3F6FF" />
          </Pressable>
        </View>

        <View style={styles.body}>
          <SlideBody id={id} story={story} mode="story" onToggleSpent={(s) => void toggleSpent(s)} />
          {/* Tap areas: left third back, the rest forward; holding pauses. The
              chips on the last screen sit above them and stay tappable. */}
          {id !== 'spent' ? (
            <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
              <View style={styles.tapRow}>
                <Pressable accessibilityRole="button" accessibilityLabel={tr('Previous')} style={{ flex: 1 }} onPress={back} onPressIn={hold} onPressOut={release} />
                <Pressable accessibilityRole="button" accessibilityLabel={tr('Next')} style={{ flex: 2 }} onPress={next} onPressIn={hold} onPressOut={release} />
              </View>
            </View>
          ) : null}
        </View>

        {id === 'spent' ? (
          <>
            <PrimaryButton label={tr('Share this whole report')} onPress={() => setSheet(true)} />
            <View style={styles.row}>
              <TextButton label={tr('Back')} onPress={back} style={{ flex: 1 }} />
              <TextButton label={tr('Share this screen')} onPress={() => void shareCard({ kind: 'slide', id })} style={{ flex: 1 }} />
            </View>
          </>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => void shareCard({ kind: 'slide', id })}
            style={({ pressed }) => [styles.shareBtn, pressed && { opacity: 0.8 }]}
          >
            <Icon name="msg" size={18} color="#F3F6FF" />
            <Text style={[t.button, { color: '#F3F6FF' }]}>{tr('Share this')}</Text>
          </Pressable>
        )}
        {id !== 'spent' ? <Text style={[t.caption, styles.hint]}>{tr('Tap to continue · hold to pause')}</Text> : null}
      </View>

      {busy ? (
        <View style={[StyleSheet.absoluteFill, styles.centerAll, { backgroundColor: 'rgba(3,5,10,0.4)' }]}>
          <ActivityIndicator color="#6EE7B7" />
        </View>
      ) : null}

      {/* The card being shared, in view at a fixed 9:16 (scaled down to fit; the image is not). */}
      {target ? (
        <View style={[StyleSheet.absoluteFill, styles.centerAll, styles.making]} pointerEvents="none">
          <View style={{ transform: [{ scale: Math.min(1, (winW - 32) / CARD_W, (winH - insets.top - insets.bottom - 96) / CARD_H) }] }}>
            <View ref={cardRef} collapsable={false}>
              <ShareBoundary onError={() => (cardFailed.current = true)}>
                <ShareCard story={story} target={target} />
              </ShareBoundary>
            </View>
          </View>
          <Text style={[t.caption, { color: 'rgba(243,246,255,0.75)' }]}>{tr('Making your image…')}</Text>
        </View>
      ) : null}

      <Modal visible={sheet} transparent animationType="slide" onRequestClose={() => setSheet(false)}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Close')} style={styles.scrim} onPress={() => { setSheet(false); setSequence(null); }} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}>
          <View style={styles.handle} />
          <Text accessibilityRole="header" style={[t.display, { fontSize: 24, color: '#F3F6FF' }]}>{tr('Share your whole week')}</Text>
          <Text style={[t.caption, { color: 'rgba(243,246,255,0.7)' }]}>{tr('Only totals are shared: never which apps.')}</Text>
          {sequence === null ? (
            <>
              <Option icon="bars" title={tr('One image')} sub={tr('All the highlights on one card, for your story or a chat')} onPress={() => void shareCard({ kind: 'summary' })} />
              <Option
                icon="copy"
                title={tr('{n} story images', { n: screens.length })}
                sub={tr('Every screen as its own image, one after another')}
                onPress={() => setSequence(0)}
              />
            </>
          ) : (
            <>
              <Text style={[t.body, { color: '#F3F6FF' }]}>
                {tr('Share them one by one: each opens your share menu, for example for your Instagram story.')}
              </Text>
              <PrimaryButton
                label={tr('Share image {n} of {total}', { n: sequence + 1, total: screens.length })}
                // One share at a time: a second tap while the menu opens would skip an image.
                disabled={busy}
                onPress={() => {
                  const i = sequence;
                  void shareCard({ kind: 'slide', id: screens[i]! }).then(() => {
                    if (i + 1 < screens.length) {
                      // The menu closed for the capture; back for the next image.
                      setSequence(i + 1);
                      setSheet(true);
                    } else {
                      // All shared: done, rather than back to the two choices.
                      setSequence(null);
                      setSheet(false);
                    }
                  });
                }}
              />
            </>
          )}
          <TextButton label={tr('Cancel')} onPress={() => { setSheet(false); setSequence(null); }} />
        </View>
      </Modal>
    </View>
  );
}

/** A shared image: the screen without buttons or app names, our name at the bottom. */
function ShareCard({ story, target }: { story: WeekStory; target: Target }) {
  return (
    <View style={styles.card}>
      <SlideBackground id={target.kind === 'summary' ? 'summary' : target.id} />
      <View style={styles.cardInner}>
        <ShareHeader range={formatWeekRange(new Date(keyStart(story.range.first)))} />
        {target.kind === 'summary' ? <SummaryBody story={story} /> : <SlideBody id={target.id} story={story} mode="share" />}
        <View style={{ flex: 1 }} />
        <ShareFooter />
      </View>
    </View>
  );
}

function Option({ icon, title, sub, onPress }: { icon: 'bars' | 'copy'; title: string; sub: string; onPress: () => void }) {
  const { t } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.option, pressed && { opacity: 0.85 }]}>
      <View style={styles.optionIcon}>
        <Icon name={icon} size={22} color="#E9D5FF" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[t.bodyMedium, { color: '#F3F6FF' }]}>{title}</Text>
        <Text style={[t.caption, { color: 'rgba(243,246,255,0.7)' }]}>{sub}</Text>
      </View>
    </Pressable>
  );
}

/** Text instead of an image, where an image cannot be made (the web preview). */
/** The week as text, when an image cannot be made. Never throws: sharing is optional. */
async function shareText(story: WeekStory): Promise<void> {
  await Share.share({ message: summaryText(story) }).catch(() => undefined);
}

function summaryText(story: WeekStory): string {
  const lines = [
    story.wonBack > 0 ? tr('I won back {time} this week with ScreenLimit.', { time: formatDuration(story.wonBack) }) : tr('My week with ScreenLimit: {n} a day.', { n: formatDuration(story.avg) }),
    story.spentOn.length > 0 ? tr('Spent on {list}.', { list: spentList(story.spentOn) }) : null,
    // The Play listing once it is linked (src/config/contact.ts), the website until then.
    APP_DOWNLOAD_URL || shareUrl(),
  ];
  return lines.filter(Boolean).join('\n');
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pad: { paddingHorizontal: space.lg, gap: space.md },
  centerAll: { alignItems: 'center', justifyContent: 'center', gap: space.md },
  bars: { flexDirection: 'row', gap: 3 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  barFill: { height: 3, backgroundColor: '#F3F6FF' },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: space.md },
  tapRow: { flex: 1, flexDirection: 'row' },
  row: { flexDirection: 'row', gap: space.sm },
  shareBtn: {
    minHeight: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    backgroundColor: 'rgba(255,255,255,0.10)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  hint: { textAlign: 'center', fontSize: 11, color: 'rgba(243,246,255,0.55)' },
  making: { gap: space.md, backgroundColor: '#03050A' },
  card: { width: CARD_W, height: CARD_H, overflow: 'hidden', borderRadius: 0 },
  cardInner: { flex: 1, padding: 22, gap: 11 },
  scrim: { flex: 1, backgroundColor: 'rgba(3,5,10,0.6)' },
  sheet: {
    gap: space.md,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: 'rgba(233,213,255,0.3)',
    backgroundColor: '#121629',
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)' },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: 18, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.14)', backgroundColor: 'rgba(255,255,255,0.04)' },
  optionIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
});
