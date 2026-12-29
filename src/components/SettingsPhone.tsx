import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { LISTED_NAME } from '@/config/trial';
import { tr } from '@/i18n';
import { switchSteps, type SwitchKind, type TapStep } from '@/lib/switchSteps';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { space, useTheme } from '@/theme';

import Icon from './Icon';
import Logo from './Logo';

/**
 * Android's own settings, played in a small phone (Geoff, 2026-12-25: "in the
 * colors of the Android settings, so you recognize it"). The colors here copy
 * the phone's settings app, light or dark as the phone is set, and are the one
 * place that does not use the Aurora palette.
 */
type Look = { page: string; card: string; line: string; text: string; sub: string; bar: string; on: string; off: string; knob: string; accent: string; dialog: string; press: string; radius: number };
const SAMSUNG: Record<'light' | 'dark', Look> = {
  light: { page: '#F2F2F5', card: '#FFFFFF', line: '#EBEBEE', text: '#101012', sub: '#76767A', bar: '#DADADE', on: '#3E7BFA', off: '#B4B4B9', knob: '#FFFFFF', accent: '#2C66E3', dialog: '#FFFFFF', press: 'rgba(0,0,0,0.09)', radius: 20 },
  dark: { page: '#000000', card: '#19191C', line: '#2B2B2F', text: '#FAFAFA', sub: '#9A9A9F', bar: '#3A3A3F', on: '#3E7BFA', off: '#5A5A60', knob: '#FFFFFF', accent: '#7DA9FF', dialog: '#26262A', press: 'rgba(255,255,255,0.14)', radius: 20 },
};
const ANDROID: Record<'light' | 'dark', Look> = {
  light: { page: '#F3F3FA', card: '#FFFFFF', line: '#ECECF2', text: '#1A1B20', sub: '#5C5E67', bar: '#DADBE3', on: '#415F91', off: '#A5A7B0', knob: '#FFFFFF', accent: '#415F91', dialog: '#E8E8F0', press: 'rgba(0,0,0,0.08)', radius: 14 },
  dark: { page: '#121318', card: '#1F2025', line: '#2B2C32', text: '#E3E2E9', sub: '#C4C6D0', bar: '#3B3D45', on: '#7796C8', off: '#5A5C65', knob: '#FFFFFF', accent: '#AAC7FF', dialog: '#292A30', press: 'rgba(255,255,255,0.12)', radius: 14 },
};

const MOVE_MS = 800;
const TAP_MS = 750;
const END_MS = 1800;
const W = 272;
const H = 262;
const LIST_Y = 112;
/** Where the finger goes, per kind of step. */
const TARGET: Record<TapStep['type'], { x: number; y: number }> = {
  row: { x: 212, y: LIST_Y },
  app: { x: 212, y: LIST_Y },
  switch: { x: W - 56, y: 74 },
  button: { x: W - 62, y: 224 },
};

export default function SettingsPhone({ kind }: { kind: SwitchKind }) {
  const { c, t, reducedMotion } = useTheme();
  const [phone, setPhone] = useState<{ maker: string; dark: boolean } | null>(null);
  useEffect(() => {
    void Promise.all([PauseLoopNative.getOemName().catch(() => ''), PauseLoopNative.isSystemDark().catch(() => true)]).then(([maker, dark]) => setPhone({ maker, dark }));
  }, []);
  if (!phone) return <View style={{ height: H + 34 }} />;
  const steps = switchSteps(kind, phone.maker);
  const look = (phone.maker.toLowerCase() === 'samsung' ? SAMSUNG : ANDROID)[phone.dark ? 'dark' : 'light'];
  return (
    <View style={{ gap: space.sm }} accessible accessibilityLabel={tr('In Android’s settings, tap: {steps}', { steps: steps.map((s) => s.text).join(', ') })}>
      {reducedMotion ? <Still steps={steps} look={look} /> : <Movie kind={kind} steps={steps} look={look} />}
      <Text style={[t.body, { fontSize: 14, lineHeight: 20, textAlign: 'center', color: c.textSecondary }]}>
        {kind === 'accessibility' ? tr('Android shows its own warning here, the same one for every app with this switch. After Allow, Turtle Mode comes back by itself.') : tr('Then Turtle Mode comes back. If not, just tap back.')}
      </Text>
    </View>
  );
}

function Movie({ kind, steps, look }: { kind: SwitchKind; steps: TapStep[]; look: Look }) {
  const { c, t } = useTheme();
  /** steps.length is the last scene: done. */
  const [scene, setScene] = useState(0);
  const [tapped, setTapped] = useState(false);
  const step = steps[scene];
  const slide = useSharedValue(0);
  const x = useSharedValue(130);
  const y = useSharedValue(220);
  const press = useSharedValue(0);

  useEffect(() => {
    // The question comes over the page that was there already; every other page slides in.
    slide.value = !step || step.type === 'button' ? 0 : 1;
    slide.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.quad) });
    if (!step) {
      const again = setTimeout(() => {
        x.value = 130;
        y.value = 220;
        setTapped(false);
        setScene(0);
      }, END_MS);
      return () => clearTimeout(again);
    }
    const to = TARGET[step.type];
    const move = { duration: 420, easing: Easing.inOut(Easing.quad) };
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  const page = useAnimatedStyle(() => ({ opacity: 1 - slide.value, transform: [{ translateX: slide.value * 46 }] }));
  const finger = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: 1 - press.value * 0.18 }] }));

  const first = kind === 'usage' ? tr('Usage access') : kind === 'overlay' ? tr('Show on top of other apps') : tr('Accessibility');
  const list = step?.type === 'row' || step?.type === 'app';
  const title = list ? (step.type === 'app' && steps[0]!.type === 'row' ? steps[0]!.text : first) : LISTED_NAME;
  const on = !step || step.type === 'button' ? step === undefined || tapped : tapped && step.type === 'switch';
  const caption = !step ? tr('Done!') : step.type === 'switch' ? tr('Turn the switch on') : tr('Tap “{name}”', { name: step.text });
  const switchText = steps.find((s) => s.type === 'switch')?.text;

  return (
    <View style={styles.center}>
      <Text style={[t.heading, { textAlign: 'center', color: step ? c.textPrimary : c.accent }]}>{step ? `${scene + 1}. ${caption}` : caption}</Text>
      <View style={[styles.screen, { backgroundColor: look.page }]} importantForAccessibility="no-hide-descendants">
        <Animated.View style={[styles.page, page]}>
          <View style={styles.titleRow}>
            <Icon name="back" size={16} color={look.text} strokeWidth={2.2} />
            <Text numberOfLines={1} style={[styles.title, { color: look.text }]}>{title}</Text>
          </View>
          {list ? (
            <View style={[styles.card, { backgroundColor: look.card, borderRadius: look.radius }]}>
              <Other look={look} width="46%" />
              <View style={[styles.item, { borderTopWidth: 1, borderTopColor: look.line, backgroundColor: tapped ? look.press : 'transparent' }]}>
                {step.type === 'app' ? <AppMark /> : <View style={[styles.mark, { backgroundColor: look.accent }]}><Icon name="plus" size={15} color="#FFFFFF" strokeWidth={2.4} /></View>}
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={[styles.name, { color: look.text }]}>{step.text}</Text>
                  {step.type === 'app' ? <Text style={[styles.sub, { color: look.sub }]}>{tr('Off')}</Text> : null}
                </View>
              </View>
              <Other look={look} width="60%" line />
              <Other look={look} width="38%" line />
            </View>
          ) : (
            <>
              <View style={[styles.card, styles.item, { backgroundColor: look.card, borderRadius: look.radius }]}>
                <Text numberOfLines={2} style={[styles.name, { flex: 1, color: look.text }]}>{kind === 'accessibility' ? (on ? tr('On') : tr('Off')) : switchText}</Text>
                <Switch on={on} look={look} />
              </View>
              <View style={{ gap: 8, paddingHorizontal: 14, paddingTop: 6 }}>
                <View style={[styles.bar, { width: '88%', backgroundColor: look.bar }]} />
                <View style={[styles.bar, { width: '64%', backgroundColor: look.bar }]} />
              </View>
              {step?.type === 'button' ? (
                <View style={styles.shade}>
                  <View style={[styles.dialog, { backgroundColor: look.dialog, borderRadius: look.radius + 4 }]}>
                    <View style={[styles.bar, { width: '86%', backgroundColor: look.bar }]} />
                    <View style={[styles.bar, { width: '58%', backgroundColor: look.bar }]} />
                    <Text style={[styles.allow, { color: look.accent, backgroundColor: tapped ? look.press : 'transparent' }]}>{step.text}</Text>
                  </View>
                </View>
              ) : null}
            </>
          )}
        </Animated.View>
        {step ? (
          <Animated.View style={[styles.hand, finger]}>
            <Finger />
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

/** With "Remove animations" on: the same steps as a list with numbers (CLAUDE.md rule 7). */
function Still({ steps, look }: { steps: TapStep[]; look: Look }) {
  return (
    <View style={[styles.still, { backgroundColor: look.page }]}>
      {steps.map((s, i) => (
        <View key={`${s.type}${s.text}`} style={[styles.item, { backgroundColor: look.card, borderRadius: look.radius }]}>
          <Text style={[styles.name, { width: 16, fontWeight: '700', color: look.accent }]}>{i + 1}</Text>
          {s.type === 'app' ? <AppMark /> : null}
          <Text numberOfLines={2} style={[styles.name, { flex: 1, color: s.type === 'button' ? look.accent : look.text }]}>{s.text}</Text>
          {s.type === 'switch' ? <Switch on look={look} /> : null}
        </View>
      ))}
    </View>
  );
}

const Other = ({ look, width, line = false }: { look: Look; width: `${number}%`; line?: boolean }) => (
  <View style={[styles.item, line && { borderTopWidth: 1, borderTopColor: look.line }]}>
    <View style={[styles.mark, { backgroundColor: look.bar }]} />
    <View style={[styles.bar, { width, backgroundColor: look.bar }]} />
  </View>
);

const AppMark = () => (
  <View style={[styles.mark, { backgroundColor: '#1A1648' }]}>
    <Logo height={18} />
  </View>
);

const Switch = ({ on, look }: { on: boolean; look: Look }) => (
  <View style={[styles.track, { backgroundColor: on ? look.on : look.off, alignItems: on ? 'flex-end' : 'flex-start' }]}>
    <View style={[styles.knob, { backgroundColor: look.knob }]} />
  </View>
);

function Finger() {
  return (
    <Svg width={34} height={38} viewBox="0 0 34 38">
      <Path
        d="M11 4.5a3 3 0 0 1 6 0V16l1.2.1V14.5a2.6 2.6 0 0 1 5.2 0v2.3h.9a2.4 2.4 0 0 1 4.7.7V26c0 6-3.7 10-9.500 10-4.700 0-7.200-1.900-9.500-5.600L4.700 23.500c-1.700-2.900 1.900-5.300 4.100-3l2.200 2.300z"
        fill="#FFFFFF"
        stroke="#0B1020"
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: space.sm },
  screen: { width: W, height: H, borderRadius: 30, borderWidth: 4, borderColor: '#4A4D55', overflow: 'hidden' },
  page: { flex: 1, padding: 10, gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 30, paddingHorizontal: 6 },
  // The phone's own font, as in its settings.
  title: { flex: 1, fontSize: 17, lineHeight: 22, fontWeight: '600' },
  card: { overflow: 'hidden' },
  item: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 },
  name: { fontSize: 14, lineHeight: 18 },
  sub: { fontSize: 11, lineHeight: 14 },
  mark: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  bar: { height: 8, borderRadius: 4 },
  shade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end', padding: 8, backgroundColor: 'rgba(0,0,0,0.38)' },
  dialog: { gap: 9, padding: 16, paddingBottom: 8 },
  allow: { alignSelf: 'flex-end', fontSize: 15, lineHeight: 20, fontWeight: '700', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, overflow: 'hidden' },
  hand: { position: 'absolute', left: 0, top: 0 },
  track: { width: 42, height: 24, borderRadius: 12, justifyContent: 'center', paddingHorizontal: 3 },
  knob: { width: 18, height: 18, borderRadius: 9 },
  still: { gap: 8, padding: 10, borderRadius: 24 },
});
