import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Icon } from '@/components';
import { tr } from '@/i18n';
import { switchSteps, type SwitchKind, type TapStep } from '@/lib/switchSteps';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { space, useTheme } from '@/theme';

const BLUE = '#8AB4F8';
const LIGHT = '#E8EAED';

/** Android's own page, drawn: what to tap, in order. The finger moves along; without animations it stays put. */
export default function SwitchPicture({ kind }: { kind: SwitchKind }) {
  const { c, t, reducedMotion } = useTheme();
  const [maker, setMaker] = useState('');
  const [at, setAt] = useState(0);
  useEffect(() => {
    void PauseLoopNative.getOemName().then(setMaker).catch(() => undefined);
  }, []);
  const steps = switchSteps(kind, maker);
  const count = steps.length;
  useEffect(() => {
    if (reducedMotion) return;
    const timer = setInterval(() => setAt((i) => i + 1), 1400);
    return () => clearInterval(timer);
  }, [reducedMotion]);
  const now = reducedMotion ? -1 : at % count;

  return (
    <View style={{ gap: space.md }}>
      <View
        accessible
        accessibilityLabel={tr('In Android’s settings, tap: {steps}', { steps: steps.map((s) => s.text).join(', ') })}
        style={styles.phone}
      >
        {steps.map((s, i) => (
          <View key={`${s.type}${s.text}`} style={[styles.line, i === now && { zIndex: 1 }]}>
            <View style={[styles.number, { backgroundColor: i === now ? c.accent : 'rgba(255,255,255,0.12)' }]}>
              <Text style={[t.caption, { fontSize: 13, fontWeight: '800', color: i === now ? c.textOnAccent : LIGHT }]}>{i + 1}</Text>
            </View>
            <View style={[styles.row, i === now && { borderColor: c.accent, backgroundColor: 'rgba(52,211,153,0.12)' }]}>
              <Mark step={s} done={now < 0 || i <= now} />
              {i === now ? (
                <View style={styles.finger}>
                  <Finger />
                </View>
              ) : null}
            </View>
          </View>
        ))}
      </View>
      <Text style={[t.body, { fontSize: 15, lineHeight: 21, textAlign: 'center', color: c.textSecondary }]}>
        {kind === 'accessibility' ? tr('Then ScreenLimit comes back by itself.') : tr('Then ScreenLimit comes back. If not, just tap back.')}
      </Text>
    </View>
  );
}

function Mark({ step, done }: { step: TapStep; done: boolean }) {
  const { t } = useTheme();
  const text = [t.body, { flex: 1, fontSize: 15, lineHeight: 20, color: LIGHT }];
  if (step.type === 'button') {
    return <Text style={[t.button, { flex: 1, fontSize: 15, textAlign: 'right', paddingRight: 6, color: BLUE }]}>{step.text}</Text>;
  }
  return (
    <>
      {step.type === 'app' ? (
        <View style={styles.app}>
          <Icon name="shield" size={14} color="#FFFFFF" strokeWidth={2.4} />
        </View>
      ) : null}
      <Text numberOfLines={2} style={text}>{step.text}</Text>
      {step.type === 'switch' ? (
        <View style={[styles.track, { backgroundColor: done ? BLUE : '#5F6368', alignItems: done ? 'flex-end' : 'flex-start' }]}>
          <View style={styles.knob} />
        </View>
      ) : (
        <Icon name="chev" size={16} color="#9AA0A6" />
      )}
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
  phone: { gap: space.sm, padding: space.md, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', backgroundColor: '#17181C' },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  number: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  row: { flex: 1, minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, borderRadius: 14, borderWidth: 1, borderColor: 'transparent', backgroundColor: '#232529' },
  app: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#8B5CF6' },
  track: { width: 38, height: 22, borderRadius: 11, justifyContent: 'center', paddingHorizontal: 3 },
  knob: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#FFFFFF' },
  finger: { position: 'absolute', right: 8, top: 24 },
});
