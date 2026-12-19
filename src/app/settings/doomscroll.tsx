import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import {
  AccessibilityNotice,
  Chip,
  GlassCard,
  Icon,
  SelectPill,
  SettingsScreen,
  TextButton,
  Toggle,
  useNeedsAccessibility,
  type IconName,
} from '@/components';
import { getSetting, setSetting } from '@/db/repositories';
import { dayKey } from '@/lib/day';
import {
  AFTER_CHOICES,
  DEFAULT_DOOMSCROLL,
  NIGHT_AFTER_CHOICES,
  effectiveSettings,
  metersLabel,
  type DoomscrollSettings,
} from '@/lib/doomscroll';
import { formatDecimal } from '@/lib/format';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { requirePremium, usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * Settings → Doomscroll limit, a Premium module since 2026-10-13: the pause
 * after 15 minutes (8 late in the evening), longer each time, with the
 * check-in and the scroll meter, your own limits and the screen that slowly
 * dims. Without Premium it stays off, and switching it on opens the paywall.
 */
export default function DoomscrollSettingsScreen() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const entitled = usePremium((s) => s.entitled);
  const needsAccessibility = useNeedsAccessibility();
  const on = settings.isModuleOn('doomscroll');

  const [saved, setSaved] = useState<Partial<DoomscrollSettings> | null>(null);
  const [today, setToday] = useState<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      void getSetting<Partial<DoomscrollSettings> | null>('doomscroll', null).then(setSaved);
      void PauseLoopNative.getScrolledMeters(dayKey(new Date())).then((m) =>
        setToday(Object.values(m).reduce((sum, v) => sum + v, 0)),
      );
    }, []),
  );

  const current = effectiveSettings(saved, entitled);

  async function change(patch: Partial<DoomscrollSettings>) {
    if (!requirePremium('doomscroll')) return;
    const next = { ...DEFAULT_DOOMSCROLL, ...(saved ?? {}), ...patch };
    setSaved(next);
    await setSetting('doomscroll', next);
  }

  const how: { icon: IconName; text: string }[] = [
    {
      icon: 'wave',
      text: tr('After {minutes} minutes of scrolling without a break in one of your apps, a pause opens right there.', {
        minutes: current.afterMin,
      }),
    },
    { icon: 'eye', text: tr('Watching a video or listening to a podcast does not count. Only scrolling does.') },
    // Only when the evening limit differs (Premium); free is 15 minutes all day.
    ...(current.nightAfterMin !== current.afterMin
      ? [{
          icon: 'moon' as IconName,
          text: tr('From {hour}:00 it comes sooner: after {minutes} minutes.', {
            hour: current.nightFrom,
            minutes: current.nightAfterMin,
          }),
        }]
      : []),
    { icon: 'lock', text: tr('Keep going and the next pause is longer: 8, then 16, then 24 seconds.') },
    { icon: 'check', text: tr('One question each time: do you feel better than when you started?') },
  ];

  return (
    <SettingsScreen help="doomscroll"
      backLabel={tr('Settings')}
      title={tr('Scroll limit')}
      subtitle={tr('A pause in the middle of a long scroll. It never blocks: “5 more minutes” is always there.')}
      headerRight={
        <Toggle
          value={on}
          label={tr('Scroll limit')}
          onChange={(v) => {
            void settings.setModule('doomscroll', v);
          }}
        />
      }
    >
      <GlassCard style={[styles.card, { opacity: on ? 1 : 0.55 }]}>
        {how.map((line) => (
          <View key={line.text} style={styles.row}>
            <Icon name={line.icon} size={18} color={c.accent} />
            <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textPrimary }]}>{line.text}</Text>
          </View>
        ))}
      </GlassCard>

      {today !== null && today >= 1 ? (
        <GlassCard style={styles.card}>
          <Text style={[t.label, { color: c.textMuted }]}>{tr('Scroll meter')}</Text>
          <Text style={[t.numeric, { color: c.textPrimary }]}>{metersLabel(today, formatDecimal)}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {tr('How far your thumb scrolled today in your chosen apps. Measured on this phone, never sent anywhere.')}
          </Text>
        </GlassCard>
      ) : null}

      {on && needsAccessibility ? <AccessibilityNotice feature={tr('The scroll meter and dimming')} /> : null}

      <GlassCard style={styles.card}>
        <View style={styles.head}>
          <Text style={[t.heading, { flex: 1, color: c.textPrimary }]}>{tr('Your own limit')}</Text>
          {!entitled ? <Chip label={tr('Premium')} tone="tint" /> : null}
        </View>
        <Text style={[t.caption, { color: c.textSecondary }]}>{tr('During the day')}</Text>
        <View style={styles.pills}>
          {AFTER_CHOICES.map((m) => (
            <SelectPill
              key={m}
              label={tr('{m} min', { m })}
              selected={current.afterMin === m}
              onPress={() => void change({ afterMin: m })}
            />
          ))}
        </View>
        <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Late in the evening')}</Text>
        <View style={styles.pills}>
          {NIGHT_AFTER_CHOICES.map((m) => (
            <SelectPill
              key={m}
              label={tr('{m} min', { m })}
              selected={current.nightAfterMin === m}
              onPress={() => void change({ nightAfterMin: m })}
            />
          ))}
        </View>
      </GlassCard>

      <GlassCard style={[styles.card, styles.between]}>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.head}>
            <Text style={[t.heading, { flex: 1, color: c.textPrimary }]}>{tr('Dim the screen')}</Text>
            {!entitled ? <Chip label={tr('Premium')} tone="tint" /> : null}
          </View>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {tr('After “5 more minutes” the screen slowly gets darker and warmer. It lifts the moment you leave the app.')}
          </Text>
        </View>
        <Toggle value={current.dim} label={tr('Dim the screen')} onChange={(v) => void change({ dim: v })} />
      </GlassCard>

      <TextButton label={tr('See your doomscroll pattern')} onPress={() => router.push('/week')} />
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm, borderRadius: 22 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  between: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
