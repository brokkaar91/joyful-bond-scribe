import React from 'react';
import { StyleSheet, View } from 'react-native';

import { GlassCard, SelectPill, SettingsScreen } from '@/components';
import { tr } from '@/i18n';
import { LANGUAGES, languageName, type LanguageChoice } from '@/i18n/detect';
import { rescheduleForLanguage } from '@/services/notifications';
import { useSettings } from '@/store/settings';
import { space } from '@/theme';

const CHOICES: LanguageChoice[] = [...LANGUAGES, 'system'];

/** Settings → Language. A choice applies at once; the screens are rebuilt in it. */
export default function LanguageSettings() {
  const settings = useSettings();
  return (
    <SettingsScreen
      backLabel={tr('Settings')}
      title={tr('Language')}
      subtitle={tr('ScreenLimit speaks English, Dutch, German and French. English unless you pick another, or let it follow your phone.')}
    >
      <GlassCard style={styles.card}>
        <View style={styles.pills}>
          {CHOICES.map((choice) => (
            <SelectPill
              key={choice}
              label={languageName(choice)}
              selected={settings.language === choice}
              onPress={() => {
                if (choice === settings.language) return;
                void settings.setLanguage(choice).then(rescheduleForLanguage);
              }}
            />
          ))}
        </View>
      </GlassCard>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
