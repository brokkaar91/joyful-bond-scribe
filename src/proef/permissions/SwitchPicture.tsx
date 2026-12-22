import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Icon } from '@/components';
import { APP_NAME } from '@/config/trial';
import { tr } from '@/i18n';
import { switchSteps, type SwitchKind, type TapStep } from '@/lib/switchSteps';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { space, useTheme } from '@/theme';

import StepShield from '../rules/StepShield';

const BLUE = '#8AB4F8';
const LIGHT = '#E8EAED';

/** Each step: the page slides in, the finger goes there, taps, and on to the next. */
const MOVE_MS = 700;
const TAP_MS = 550;
const END_MS = 1700;

/**
 * What to do on Android's own pages, played in a small phone, over and over.
 * With "Remove animations" on it is a still list with numbers (CLAUDE.md rule 7).
 */
export default function SwitchPicture({ kind }: { kind: SwitchKind }) {
  const { c, t, reducedMotion } = useTheme();
  const [maker, setMaker] = useState<string | null>(null);
  useEffect(() => {
    void PauseLoopNative.getOemName()
      .catch(() => '')
      .then(setMaker);
  }, []);
  const steps = switchSteps(kind, maker ?? '');

  return (
    <View style={{ gap: space.md }}>
      <View accessible accessibilityLabel={tr('In Android’s settings, tap: {steps}', { steps: steps.map((s) => s.text).join(', ') })}>
        {reducedMotion ? <Still steps={steps} /> : <Movie key={maker} kind={kind} steps={steps} />}
      </View>
      <Text style={[t.body, { fontSize: 15, lineHeight: 21, textAlign: 'center', color: c.textSecondary }]}>
        {kind === 'accessibility' ? tr('Then ScreenLimit comes back by itself.') : tr('Then ScreenLimit comes back. If not, just tap back.')}
      </Text>
    </View>
  );
}

/** Where the finger goes on the small screen, per kind of step. */
const TARGET: Record<TapStep['type'], { x: number; y: number }> = {
  row: { x: 150, y: 116 },
  app: { x: 150, y: 116 },
  switch: { x: 199, y: 66 },
  button: { x: 176, y: 186 },
};

function Movie({ kind, steps }: { kind: SwitchKind; steps: TapStep[] }) {
  const { c, t } = useTheme();
  /** steps.length is the last scene: done. */
  const [scene, setScene] = useState(0);
  const [tapped, setTapped] = useState(false);
  const step = steps[scene];

  const slide = useSharedValue(0);
  const x = useSharedValue(120);
  const y = useSharedValue(200);
  const press = useSharedValue(0);

  useEffect(() => {
    // The question comes over the page that was there already; every other page slides in.
    slide.value = step?.type === 'button' ? 0 : 1;
    slide.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.quad) });
    if (!step) {
      const again = setTimeout(() => {
        x.value = 120;
        y.value = 200;
        setTapped(false);
        setScene(0);
      }, END_MS);
      return () => clearTimeout(again);
    }
    const to = TARGET[step.type];
    const move = { duration: 380, easing: Easing.inOut(Easing.quad) };
    x.value = withDelay(180, withTiming(to.x, move));
    y.value = withDelay(180, withTiming(to.y, move));
    const tap = setTimeout(() => {
      setTapped(true);
      press.value = withSequence(withTiming(1, { duration: 110 }), withTiming(0, { duration: 240 }));
    }, MOVE_MS);
    const next = setTimeout(() => {
      setTapped(false);
      setScene((n) => n + 1);
    }, MOVE_MS + TAP_MS);
    return () => {
      clearTimeout(tap);
      clearTimeout(next);
    };
    // The steps only change with the phone's brand, and then this starts over (key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  const page = useAnimatedStyle(() => ({ opacity: 1 - slide.value, transform: [{ translateX: slide.value * 46 }] }));
  const finger = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: 1 - press.value * 0.18 }] }));
  const ring = useAnimatedStyle(() => ({ opacity: press.value * 0.7, transform: [{ translateX: x.value - 14 }, { translateY: y.value - 18 }, { scale: 0.5 + press.value * 0.6 }] }));

  const title = kind === 'usage' ? tr('Usage access') : kind === 'overlay' ? tr('Show on top of other apps') : tr('Accessibility');
  const caption = !step ? tr('Done!') : step.type === 'switch' ? tr('Turn the switch on') : tr('Tap “{name}”', { name: step.text });
  const hot = tapped ? { backgroundColor: 'rgba(138,180,248,0.28)' } : null;
  const switchStep = steps.find((s) => s.type === 'switch');

  return (
    <View style={{ alignItems: 'center', gap: space.md }}>
      <View style={styles.screen} importantForAccessibility="no-hide-descendants">
        <Animated.View style={[styles.page, page]}>
          {!step ? (
            <View style={styles.end}>
              <StepShield fill={1} size={74} />
            </View>
          ) : step.type === 'row' || step.type === 'app' ? (
            <>
              <Text numberOfLines={1} style={[t.heading, styles.title]}>{step.type === 'app' && steps[0]!.type === 'row' ? steps[0]!.text : title}</Text>
              <Blank />
              <View style={[styles.item, hot]}>
                {step.type === 'app' ? <AppMark /> : null}
                <Text numberOfLines={1} style={[t.body, styles.itemText]}>{step.text}</Text>
              </View>
              <Blank />
            </>
          ) : (
            <>
              <Text numberOfLines={1} style={[t.heading, styles.title]}>{APP_NAME}</Text>
              <View style={[styles.item, step.type === 'switch' && hot]}>
                <Text numberOfLines={2} style={[t.body, styles.itemText]}>{switchStep?.text}</Text>
                <Toggle on={step.type === 'button' || tapped} />
              </View>
              <Blank />
              {step.type === 'button' ? (
                <View style={styles.dialog}>
                  <View style={[styles.bar, { width: '80%' }]} />
                  <View style={[styles.bar, { width: '55%' }]} />
                  <Text style={[t.button, styles.allow, hot]}>{step.text}</Text>
                </View>
              ) : null}
            </>
          )}
        </Animated.View>
        {step ? (
          <>
            <Animated.View style={[styles.ring, ring]} />
            <Animated.View style={[styles.hand, finger]}>
              <Finger />
            </Animated.View>
          </>
        ) : null}
      </View>
      <Text style={[t.heading, { textAlign: 'center', color: step ? c.textPrimary : c.accent }]}>{step ? `${scene + 1}. ${caption}` : caption}</Text>
    </View>
  );
}

const Blank = () => (
  <View style={styles.item}>
    <View style={[styles.appMark, { backgroundColor: '#3C4043' }]} />
    <View style={[styles.bar, { width: '55%' }]} />
  </View>
);

const AppMark = () => (
  <View style={[styles.appMark, { backgroundColor: '#8B5CF6' }]}>
    <Icon name="shield" size={13} color="#FFFFFF" strokeWidth={2.4} />
  </View>
);

const Toggle = ({ on }: { on: boolean }) => (
  <View style={[styles.track, { backgroundColor: on ? BLUE : '#5F6368', alignItems: on ? 'flex-end' : 'flex-start' }]}>
    <View style={styles.knob} />
  </View>
);

/** The same steps as a list with numbers. */
function Still({ steps }: { steps: TapStep[] }) {
  const { t } = useTheme();
  return (
    <View style={styles.phone}>
      {steps.map((s, i) => (
        <View key={`${s.type}${s.text}`} style={styles.line}>
          <View style={styles.number}>
            <Text style={[t.caption, { fontSize: 13, fontWeight: '800', color: LIGHT }]}>{i + 1}</Text>
          </View>
          <View style={styles.row}>
            <Mark step={s} />
          </View>
        </View>
      ))}
    </View>
  );
}

function Mark({ step }: { step: TapStep }) {
  const { t } = useTheme();
  if (step.type === 'button') {
    return <Text style={[t.button, { flex: 1, fontSize: 15, textAlign: 'right', paddingRight: 6, color: BLUE }]}>{step.text}</Text>;
  }
  return (
    <>
      {step.type === 'app' ? <AppMark /> : null}
      <Text numberOfLines={2} style={[t.body, { flex: 1, fontSize: 15, lineHeight: 20, color: LIGHT }]}>{step.text}</Text>
      {step.type === 'switch' ? <Toggle on /> : <Icon name="chev" size={16} color="#9AA0A6" />}
    </>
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
  screen: { width: 240, height: 226, borderRadius: 26, borderWidth: 3, borderColor: '#3A3D44', backgroundColor: '#17181C', overflow: 'hidden' },
  page: { flex: 1, padding: 10, gap: 6 },
  title: { fontSize: 15, lineHeight: 22, height: 24, color: LIGHT, paddingHorizontal: 4 },
  item: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: 10, borderRadius: 12, backgroundColor: '#232529' },
  itemText: { flex: 1, fontSize: 14, lineHeight: 18, color: LIGHT },
  bar: { height: 8, borderRadius: 4, backgroundColor: '#3C4043' },
  dialog: { position: 'absolute', left: 14, right: 14, bottom: 16, gap: space.sm, padding: 14, paddingBottom: 8, borderRadius: 18, backgroundColor: '#34373D' },
  allow: { alignSelf: 'flex-end', fontSize: 15, lineHeight: 20, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, overflow: 'hidden', color: BLUE },
  end: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hand: { position: 'absolute', left: 0, top: 0 },
  ring: { position: 'absolute', left: 0, top: 0, width: 50, height: 50, borderRadius: 25, backgroundColor: BLUE },
  appMark: { width: 24, height: 24, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  phone: { gap: space.sm, padding: space.md, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', backgroundColor: '#17181C' },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  number: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  row: { flex: 1, minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, borderRadius: 14, backgroundColor: '#232529' },
  track: { width: 38, height: 22, borderRadius: 11, justifyContent: 'center', paddingHorizontal: 3 },
  knob: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#FFFFFF' },
});
