import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { GlassButton, GlassCard, SelectPill, SettingsScreen } from '@/components';
import { tr } from '@/i18n';
import { useDeal } from '@/store/deal';
import { space, useTheme } from '@/theme';
import type { ScreenTimeStyle } from '@/widgets/ScreenTimeWidget';
import { addWidget } from '@/widgets/pin';
import { SCREEN_TIME_WIDGET, screenTimeStyle, setScreenTimeStyle } from '@/widgets/screenTimeState';
import { MAIN_WIDGET } from '@/widgets/timeLeftState';
import { ScreenTimePicture, TimeLeftPicture } from '@/widgets/WidgetPicture';

/**
 * Settings → Home-screen widgets. First the all-in-one widget (Geoff,
 * 2026-12-24): what is left per app, with Focus under it. Then the total screen
 * time (2026-12-13), in one of two looks. Each is shown as it really looks,
 * with a button that asks Android to put it on the home screen.
 */
export default function WidgetSettings() {
  const { c, t } = useTheme();
  const [style, setStyle] = useState<ScreenTimeStyle>('number');
  const [width, setWidth] = useState(0);
  const deals = useDeal((s) => s.on);

  useEffect(() => {
    void screenTimeStyle().then(setStyle);
  }, []);

  const pick = (next: ScreenTimeStyle) => {
    // Saved first: the picture under it reads the stored look.
    void setScreenTimeStyle(next).then(() => setStyle(next));
  };

  return (
    <SettingsScreen
      backLabel={tr('Settings')}
      title={tr('Home-screen widgets')}
      subtitle={deals ? tr('What you have left on your home screen, without opening ScreenLimit.') : tr('Your time and Focus on your home screen, without opening ScreenLimit.')}
    >
      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textPrimary }]}>{deals ? tr('My agreements') : tr('Time left & Focus')}</Text>
        <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))} style={styles.picture}>
          {width > 0 ? <TimeLeftPicture width={Math.min(width, 340)} /> : null}
        </View>
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {deals
            ? tr('How often each app is still okay today, and the shield empties with all of them together. Tap a time below to close them all for a while.')
            : tr('What is left of each App limit today, and the shield empties with all of them together. Tap a time to start Focus; then a green bar shows how long it still takes.')}
        </Text>
        {Platform.OS === 'android' ? <GlassButton label={tr('Put it on my home screen')} onPress={() => void addWidget(MAIN_WIDGET)} /> : null}
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textPrimary }]}>{tr('Total screen time')}</Text>
        <View style={styles.pills}>
          <SelectPill label={tr('One number')} selected={style === 'number'} onPress={() => pick('number')} />
          <SelectPill label={tr('Your week')} selected={style === 'week'} onPress={() => pick('week')} />
        </View>
        <View style={styles.picture}>{width > 0 ? <ScreenTimePicture width={Math.min(width, 340)} look={style} /> : null}</View>
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {tr('Every app together, as Android measures it. Not only the apps you chose. Your usual day is your average of the last 7 days.')}
        </Text>
        {Platform.OS === 'android' ? <GlassButton label={tr('Put it on my home screen')} onPress={() => void addWidget(SCREEN_TIME_WIDGET)} /> : null}
      </GlassCard>

      <Text style={[t.caption, { color: c.textMuted }]}>
        {tr('Measured on this phone. The widgets change when you leave an app, and at least every half hour. To make one bigger or smaller, hold it on your home screen.')}
      </Text>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  picture: { alignItems: 'center' },
});
