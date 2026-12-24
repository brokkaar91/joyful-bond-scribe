import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { GlassButton, GlassCard, SelectPill, SettingsScreen } from '@/components';
import { tr } from '@/i18n';
import { space, useTheme } from '@/theme';
import type { ScreenTimeStyle } from '@/widgets/ScreenTimeWidget';
import { addWidget } from '@/widgets/pin';
import { FOCUS_WIDGET } from '@/widgets/focusWidgetState';
import { SCREEN_TIME_WIDGET, screenTimeStyle, setScreenTimeStyle } from '@/widgets/screenTimeState';

/**
 * Settings → Home-screen widgets (Geoff, 2026-12-13). Which look the screen-time
 * widget has ("One number" by default, or "Your week"), and buttons that ask
 * Android to put a widget on the home screen.
 */
export default function WidgetSettings() {
  const { c, t } = useTheme();
  const [style, setStyle] = useState<ScreenTimeStyle>('number');

  useEffect(() => {
    void screenTimeStyle().then(setStyle);
  }, []);

  const pick = (next: ScreenTimeStyle) => {
    setStyle(next);
    void setScreenTimeStyle(next);
  };

  return (
    <SettingsScreen
      backLabel={tr('Settings')}
      title={tr('Home-screen widgets')}
      subtitle={tr('Your screen time and Focus on your home screen, with the shield. You choose what it shows.')}
    >
      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textPrimary }]}>{tr('Screen-time widget')}</Text>
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {tr('Your total screen time today: every app together, as Android measures it. Not only the apps you chose. Your usual day is your average of the last 7 days.')}
        </Text>
        <View style={styles.pills}>
          <SelectPill label={tr('One number')} selected={style === 'number'} onPress={() => pick('number')} />
          <SelectPill label={tr('Your week')} selected={style === 'week'} onPress={() => pick('week')} />
        </View>
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {style === 'number'
            ? tr('Your total screen time today in one number, against your usual day. Fits a small widget.')
            : tr('Your total screen time today, next to your week in bars. Needs a wide widget; a small one shows the number.')}
        </Text>
        {Platform.OS === 'android' ? (
          <GlassButton label={tr('Put screen time on your home screen')} onPress={() => void addWidget(SCREEN_TIME_WIDGET)} />
        ) : null}
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textPrimary }]}>{tr('Focus widget')}</Text>
        <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Start a Focus of 15, 30 or 60 minutes or 2 hours with one tap.')}</Text>
        {Platform.OS === 'android' ? (
          <GlassButton label={tr('Put Focus on your home screen')} onPress={() => void addWidget(FOCUS_WIDGET)} />
        ) : null}
      </GlassCard>

      <Text style={[t.caption, { color: c.textMuted }]}>
        {tr('Measured on this phone from Android’s screen-time log. The widget updates about every half hour, and as soon as you open ScreenLimit.')}
      </Text>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
