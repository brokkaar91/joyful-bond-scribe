import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassButton, GlassCard, Icon, SettingsScreen, type IconName } from '@/components';
import { PAUSE_STYLES, pauseStyleName, type PauseStyle } from '@/lib/pauseScene';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

function about(style: PauseStyle): string {
  switch (style) {
    case 'aurora':
      return tr('The whole screen breathes along with you.');
    case 'water':
      return tr('The app sinks slowly into dark water.');
    case 'sand':
      return tr('Your minutes today fall like sand. Needs usage access.');
    case 'pact':
      return tr('Your own promise appears word by word. Only when you have a pact, in its evening.');
    default:
      return tr('The moment picks: your pact in its evening, the sand when a timer is used up. Otherwise the pictures take turns, so the pause stays fresh.');
  }
}

const ICONS: Record<PauseStyle, IconName> = { rotate: 'star', aurora: 'wave', water: 'moon', sand: 'bars', pact: 'pen' };

/** Settings → Pause style (Geoff, 2026-10-05): taking turns, or one picture always. */
export default function PauseStyleSettings() {
  const { c, t } = useTheme();
  const style = useSettings((s) => s.pauseStyle);
  const setStyle = useSettings((s) => s.setPauseStyle);
  return (
    <SettingsScreen
      backLabel={tr('Settings')}
      title={tr('Pause style')}
      subtitle={tr('What the pause looks like. The breath, the seconds and “Open anyway” stay the same.')}
    >
      <View accessibilityRole="radiogroup" style={styles.list}>
        {PAUSE_STYLES.map((s) => {
          const on = s === style;
          return (
            <Pressable
              key={s}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${pauseStyleName(s)}. ${about(s)}`}
              onPress={() => void setStyle(s)}
            >
              <GlassCard style={[styles.card, on ? { borderColor: c.accentBorder, backgroundColor: c.accentTint } : null]}>
                <View style={[styles.tile, { backgroundColor: c.violetTint }]}>
                  <Icon name={ICONS[s]} size={20} color={c.violetText} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{pauseStyleName(s)}</Text>
                  <Text style={[t.caption, { color: c.textSecondary }]}>{about(s)}</Text>
                </View>
                {on ? <Icon name="check" size={20} color={c.accent} /> : null}
              </GlassCard>
            </Pressable>
          );
        })}
      </View>
      <GlassButton
        label={tr('Try it')}
        onPress={() => router.push({ pathname: '/pause/pause', params: { demo: '1', style: style === 'rotate' ? 'aurora' : style } })}
      />
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: MIN_TOUCH + 16, padding: space.base, borderRadius: 20 },
  tile: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
