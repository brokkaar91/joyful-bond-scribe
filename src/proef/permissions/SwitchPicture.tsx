import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View, type TextProps } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Icon, useOnShow } from '@/components';
import { APP_NAME } from '@/config/trial';
import { tr } from '@/i18n';
import { switchSteps, type SwitchKind, type TapStep } from '@/lib/switchSteps';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { space, useTheme } from '@/theme';

import StepShield from '../rules/StepShield';
import { skinFor, type Skin } from './skins';

/** Each step: the page slides in, the finger goes there, taps, and on to the next. */
const MOVE_MS = 700;
/** Scrolling down to the row first. */
const SCROLL_MS = 750;
const TAP_MS = 600;
const END_MS = 1700;

const WIDTH = 264;
const HEIGHT = 280;
const BAR = 44;
const ROW = 42;
/** The large title on top of Samsung's pages, and how far the page scrolls to its last row. */
const BIG_TITLE = 90;
const SCROLL = 130;

/**
 * What to do on Android's own pages, played in a small phone, over and over.
 * It looks like the settings of the phone it runs on, not like ScreenLimit
 * (Geoff, 2026-12-22): Samsung's or plain Android's, in dark or light, so
 * people recognize the page when it opens. With "Remove animations" on it is a
 * still list with numbers (CLAUDE.md rule 7).
 */
export default function SwitchPicture({ kind }: { kind: SwitchKind }) {
  const { reducedMotion } = useTheme();
  const [phone, setPhone] = useState<{ maker: string; dark: boolean } | null>(null);
  useOnShow(
    useCallback(() => {
      void Promise.all([PauseLoopNative.getOemName().catch(() => ''), PauseLoopNative.isSystemDark().catch(() => true)]).then(([maker, dark]) =>
        setPhone((was) => (was && was.maker === maker && was.dark === dark ? was : { maker, dark })),
      );
    }, []),
  );
  if (!phone) return <View style={{ height: HEIGHT + 40 }} />;
  const steps = switchSteps(kind, phone.maker);
  const skin = skinFor(phone.maker, phone.dark);
  return (
    <View accessible accessibilityLabel={tr('In Android’s settings, tap: {steps}', { steps: steps.map((s) => s.text).join(', ') })}>
      {reducedMotion ? <Still steps={steps} skin={skin} /> : <Movie key={`${phone.maker}${phone.dark}`} kind={kind} steps={steps} skin={skin} />}
    </View>
  );
}

/** Where the finger goes on the small screen. */
function target(step: TapStep, kind: SwitchKind, steps: TapStep[]): { x: number; y: number } {
  if (step.type === 'row') return { x: 150, y: BAR + BIG_TITLE - SCROLL + ROW * 5 + 20 + ROW / 2 };
  if (step.type === 'app') return { x: 150, y: BAR + 34 };
  if (step.type === 'button') return { x: WIDTH / 2, y: HEIGHT - 78 };
  // Usage access and "on top" have ScreenLimit's name above the switch, except in Samsung's list.
  return { x: WIDTH - 44, y: kind === 'accessibility' || (kind === 'overlay' && steps.length === 1) ? BAR + 34 : BAR + 77 };
}

function Movie({ kind, steps, skin }: { kind: SwitchKind; steps: TapStep[]; skin: Skin }) {
  const { c, t } = useTheme();
  /** steps.length is the last scene: done. */
  const [scene, setScene] = useState(0);
  const [tapped, setTapped] = useState(false);
  const step = steps[scene];

  const slide = useSharedValue(0);
  const scroll = useSharedValue(0);
  const x = useSharedValue(130);
  const y = useSharedValue(230);
  const press = useSharedValue(0);

  useEffect(() => {
    // The question comes over the page that was there already; every other page slides in.
    slide.value = step?.type === 'button' ? 0 : 1;
    slide.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.quad) });
    scroll.value = 0;
    if (!step) {
      const again = setTimeout(() => {
        x.value = 130;
        y.value = 230;
        setTapped(false);
        setScene(0);
      }, steps.length === 1 ? END_MS / 2 : END_MS);
      return () => clearTimeout(again);
    }
    // One tap is over in a blink: give it a moment first.
    const wait = step.type === 'row' ? SCROLL_MS : steps.length === 1 ? 900 : 0;
    if (step.type === 'row') scroll.value = withDelay(300, withTiming(1, { duration: 550, easing: Easing.inOut(Easing.quad) }));
    const to = target(step, kind, steps);
    const move = { duration: 380, easing: Easing.inOut(Easing.quad) };
    x.value = withDelay(180 + wait, withTiming(to.x, move));
    y.value = withDelay(180 + wait, withTiming(to.y, move));
    const tap = setTimeout(() => {
      setTapped(true);
      press.value = withSequence(withTiming(1, { duration: 110 }), withTiming(0, { duration: 240 }));
    }, MOVE_MS + wait);
    const next = setTimeout(() => {
      setTapped(false);
      setScene((n) => n + 1);
    }, MOVE_MS + wait + TAP_MS);
    return () => {
      clearTimeout(tap);
      clearTimeout(next);
    };
    // The steps only change with the phone, and then this starts over (key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  const page = useAnimatedStyle(() => ({ opacity: 1 - slide.value, transform: [{ translateX: slide.value * 46 }] }));
  const list = useAnimatedStyle(() => ({ transform: [{ translateY: -SCROLL * scroll.value }] }));
  const smallTitle = useAnimatedStyle(() => ({ opacity: scroll.value }));
  const finger = useAnimatedStyle(() => ({ transform: [{ translateX: x.value - 13 }, { translateY: y.value }, { scale: 1 - press.value * 0.18 }] }));
  const ring = useAnimatedStyle(() => ({ opacity: press.value * 0.45, transform: [{ translateX: x.value - 25 }, { translateY: y.value - 25 }, { scale: 0.5 + press.value * 0.5 }] }));

  const pageTitle = kind === 'usage' ? tr('Usage data access') : kind === 'overlay' ? tr('Appear on top') : tr('Accessibility');
  const caption = !step
    ? tr('Done!')
    : step.type === 'switch'
      ? tr('Turn the switch on')
      : step.type === 'row'
        ? tr('Scroll down and tap “{name}”', { name: step.text })
        : tr('Tap “{name}”', { name: step.text });
  const hot = tapped ? { backgroundColor: skin.pressed } : null;
  const group = { backgroundColor: skin.group, borderRadius: skin.radius };
  const on = step?.type === 'button' || tapped;
  const inList = kind === 'overlay' && steps.length === 1;

  const scenes = () => {
    if (!step) return null;
    if (step.type === 'row') {
      const above = [tr('TalkBack'), tr('Vision enhancements'), tr('Hearing enhancements'), tr('Interaction and dexterity')];
      return (
        <>
          <Animated.View style={list}>
            <View style={styles.bigTitle}>
              <T skin={skin} style={{ fontSize: 23, lineHeight: 30 }}>{pageTitle}</T>
            </View>
            <View style={[styles.group, group]}>
              {above.map((name, i) => (
                <Line key={name} skin={skin} text={name} first={i === 0} />
              ))}
            </View>
            <View style={[styles.group, group]}>
              <Line skin={skin} text={tr('Advanced settings')} first />
            </View>
            <View style={[styles.group, group, hot]}>
              <Line skin={skin} text={step.text} first />
            </View>
          </Animated.View>
          <Bar skin={skin} title={pageTitle} titleStyle={smallTitle} />
        </>
      );
    }
    if (step.type === 'app' || inList) {
      return (
        <>
          <View style={{ height: BAR + 8 }} />
          <View style={[styles.group, group, { overflow: 'hidden' }]}>
            <View style={[styles.app, hot]}>
              <AppMark />
              <View style={{ flex: 1 }}>
                <T skin={skin} numberOfLines={1}>{APP_NAME}</T>
                {inList ? null : <T skin={skin} soft>{tr('Off')}</T>}
              </View>
              {inList ? <Toggle on={tapped} skin={skin} /> : null}
            </View>
            {[0.5, 0.36, 0.44].map((w) => (
              <View key={w} style={[styles.app, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: skin.line }]}>
                <View style={[styles.mark, { backgroundColor: skin.blank }]} />
                <View style={[styles.blank, { width: `${w * 100}%`, backgroundColor: skin.blank }]} />
                {inList ? <View style={{ flex: 1, alignItems: 'flex-end' }}><Toggle on={false} skin={skin} /></View> : null}
              </View>
            ))}
          </View>
          <Bar skin={skin} title={kind === 'accessibility' && steps[0]!.type === 'row' ? steps[0]!.text : pageTitle} />
        </>
      );
    }
    return (
      <>
        <View style={{ height: BAR + 8 }} />
        {kind === 'accessibility' ? (
          <View style={[styles.main, { backgroundColor: on ? skin.mainOn : skin.mainOff }]}>
            <T skin={skin} style={{ flex: 1, fontWeight: '700' }}>{on ? tr('On') : tr('Off')}</T>
            <Toggle on={on} skin={skin} />
          </View>
        ) : (
          <>
            <View style={[styles.app, { height: 44, marginHorizontal: 10 }]}>
              <AppMark />
              <T skin={skin} style={{ flex: 1 }}>{APP_NAME}</T>
            </View>
            <View style={[styles.group, styles.app, group, { height: 50, marginTop: 0 }, hot]}>
              <T skin={skin} numberOfLines={2} style={{ flex: 1 }}>{steps.find((s) => s.type === 'switch')?.text}</T>
              <Toggle on={on} skin={skin} />
            </View>
          </>
        )}
        <View style={{ gap: 9, paddingHorizontal: 24, paddingTop: 14 }}>
          {['92%', '80%', '58%'].map((w) => (
            <View key={w} style={[styles.blank, { width: w as `${number}%`, backgroundColor: skin.blank }]} />
          ))}
        </View>
        <Bar skin={skin} title={kind === 'accessibility' ? APP_NAME : pageTitle} />
        {step.type === 'button' ? (
          <View style={styles.scrim}>
            <View style={[styles.dialog, { backgroundColor: skin.dialog }]}>
              <T skin={skin} style={{ fontWeight: '700', lineHeight: 19, paddingBottom: 8 }}>
                {tr('Allow {app} to have full control of your device?', { app: APP_NAME })}
              </T>
              <View style={[styles.choice, hot]}>
                <T skin={skin} style={{ color: skin.accent, fontWeight: '700' }}>{step.text}</T>
              </View>
              <View style={styles.choice}>
                <T skin={skin} style={{ color: skin.accent, fontWeight: '700' }}>{tr('Deny')}</T>
              </View>
            </View>
          </View>
        ) : null}
      </>
    );
  };

  return (
    <View style={{ alignItems: 'center', gap: space.sm }}>
      <View style={[styles.screen, { backgroundColor: step ? skin.page : '#070A12', borderColor: skin.edge }]} importantForAccessibility="no-hide-descendants">
        <Animated.View style={[{ flex: 1 }, page]}>
          {step ? (
            scenes()
          ) : (
            <View style={styles.end}>
              <StepShield fill={1} size={74} />
            </View>
          )}
        </Animated.View>
        {step ? (
          <>
            <Animated.View style={[styles.ring, { backgroundColor: skin.accent }, ring]} />
            <Animated.View style={[styles.hand, finger]}>
              <Finger />
            </Animated.View>
          </>
        ) : null}
      </View>
      <Text style={[t.heading, { minHeight: 44, fontSize: 16, lineHeight: 22, textAlign: 'center', color: step ? c.textPrimary : c.accent }]}>
        {step && steps.length > 1 ? `${scene + 1}. ${caption}` : caption}
      </Text>
    </View>
  );
}

/** Text in the phone's own letter, not ScreenLimit's. */
function T({ skin, soft = false, style, ...rest }: TextProps & { skin: Skin; soft?: boolean }) {
  return <Text {...rest} style={[styles.text, { color: soft ? skin.soft : skin.text }, soft && { fontSize: 11, lineHeight: 14 }, style]} />;
}

function Bar({ skin, title, titleStyle }: { skin: Skin; title: string; titleStyle?: { opacity: number } }) {
  return (
    <View style={[styles.bar, { backgroundColor: skin.page }]}>
      <Icon name="back" size={18} color={skin.text} strokeWidth={2} />
      <Animated.View style={[{ flex: 1 }, titleStyle]}>
        <T skin={skin} numberOfLines={1} style={{ fontSize: 16, lineHeight: 21, fontWeight: '700' }}>{title}</T>
      </Animated.View>
    </View>
  );
}

const Line = ({ skin, text, first }: { skin: Skin; text: string; first: boolean }) => (
  <View style={[styles.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: skin.line }]}>
    <T skin={skin} numberOfLines={1} style={{ flex: 1 }}>{text}</T>
  </View>
);

/** ScreenLimit's own icon: that part is ours on Android's page too. */
const AppMark = () => (
  <View style={[styles.mark, { backgroundColor: '#8B5CF6' }]}>
    <Icon name="shield" size={14} color="#FFFFFF" strokeWidth={2.4} />
  </View>
);

const Toggle = ({ on, skin }: { on: boolean; skin: Skin }) => (
  <View style={[styles.track, { backgroundColor: on ? skin.trackOn : skin.trackOff, alignItems: on ? 'flex-end' : 'flex-start' }]}>
    <View style={[styles.knob, { backgroundColor: on ? skin.knobOn : skin.knobOff }]} />
  </View>
);

/** The same steps as a list with numbers. */
function Still({ steps, skin }: { steps: TapStep[]; skin: Skin }) {
  return (
    <View style={[styles.still, { backgroundColor: skin.page, borderColor: skin.edge }]}>
      {steps.map((s, i) => (
        <View key={s.type} style={[styles.stillRow, { backgroundColor: skin.group }]}>
          <T skin={skin} soft style={{ fontSize: 14, lineHeight: 20 }}>{`${i + 1}.`}</T>
          {s.type === 'app' ? <AppMark /> : null}
          <T skin={skin} style={[{ flex: 1, fontSize: 15, lineHeight: 20 }, s.type === 'button' && { color: skin.accent, fontWeight: '700' }]}>
            {s.type === 'switch' && s.text === tr('Off') ? tr('On') : s.text}
          </T>
          {s.type === 'switch' ? <Toggle on skin={skin} /> : null}
        </View>
      ))}
    </View>
  );
}

function Finger() {
  return (
    <Svg width={34} height={38} viewBox="0 0 34 38">
      <Path
        d="M11 4.5a3 3 0 0 1 6 0V16l1.2.1V14.500a2.600 2.600 0 0 1 5.200 0v2.300h.9a2.400 2.400 0 0 1 4.700.700V26c0 6-3.700 10-9.500 10-4.700 0-7.200-1.900-9.500-5.600L4.700 23.500c-1.700-2.900 1.900-5.300 4.100-3l2.200 2.300z"
        fill="#FFFFFF"
        stroke="#0B1020"
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  screen: { width: WIDTH + 6, height: HEIGHT + 6, borderRadius: 28, borderWidth: 3, overflow: 'hidden' },
  text: { fontFamily: 'sans-serif', fontSize: 14, lineHeight: 18, includeFontPadding: false },
  bar: { position: 'absolute', left: 0, right: 0, top: 0, height: BAR, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  bigTitle: { height: BIG_TITLE + BAR, alignItems: 'center', justifyContent: 'center', paddingTop: 20 },
  group: { marginHorizontal: 10, marginBottom: 10 },
  row: { height: ROW, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  app: { height: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  main: { height: 52, marginHorizontal: 10, borderRadius: 26, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18 },
  mark: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  blank: { height: 7, borderRadius: 4 },
  scrim: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  dialog: { margin: 8, padding: 14, paddingBottom: 10, borderRadius: 24 },
  choice: { height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  end: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hand: { position: 'absolute', left: 0, top: 0 },
  ring: { position: 'absolute', left: 0, top: 0, width: 50, height: 50, borderRadius: 25 },
  track: { width: 38, height: 22, borderRadius: 11, justifyContent: 'center', paddingHorizontal: 2 },
  knob: { width: 18, height: 18, borderRadius: 9 },
  still: { gap: space.sm, padding: space.md, borderRadius: 24, borderWidth: 2 },
  stillRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, borderRadius: 16 },
});
