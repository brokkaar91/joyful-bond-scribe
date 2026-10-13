import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Chip, GlassCard, Segmented, SettingsScreen, Toggle } from '@/components';
import { FEATURES, MODULE_META, MODULE_ORDER, type ModuleKey } from '@/config/features';
import { FIRMNESS_META, type Firmness } from '@/lib/firmness';
import { moduleAllowed, type PremiumFeature } from '@/lib/premium';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { refuseStrictModuleOff } from '@/services/strictGuard';
import { requirePremium, usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * A5 — Modules.
 *
 * A module the build disabled is not shown at all; a module the user switches
 * off stops doing anything at once. This is the promise: ScreenLimit only does
 * what you asked it to.
 */
/** The paywall headline for each Premium module. */
const MODULE_FEATURE: Partial<Record<ModuleKey, PremiumFeature>> = {
  doomscroll: 'doomscroll',
  lab: 'lab',
  feed: 'feed',
  hard: 'strict',
  browserAi: 'browserAi',
  websites: 'websites',
  circle: 'circle',
};

export default function Modules() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const entitled = usePremium((s) => s.entitled);

  // Toggles save as they are tapped, so leaving by Back must update the
  // detector too, not only the Done button.
  useEffect(() => () => void syncNativeWatchLists(), []);

  // Only modules this build actually ships.
  const visible = MODULE_ORDER.filter((key) => FEATURES[key]);

  return (
    <SettingsScreen help="modules"
      backLabel={tr('Settings')}
      title={tr('What ScreenLimit does for you')}
      subtitle={tr('Switch any part on or off. ScreenLimit only does what you want.')}
      saveLabel={tr('Done')}
      onSave={() => {
        void syncNativeWatchLists();
        router.back();
      }}
    >
      <GlassCard padded={false}>
        {visible.map((key, i) => (
          <View
            key={key}
            style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline }]}
          >
            <View style={styles.rowText}>
              <View style={styles.titleRow}>
                <Text style={[t.bodyMedium, { color: c.textPrimary }]}>
                  {MODULE_META[key].title}
                </Text>
                {MODULE_META[key].premium && !entitled ? <Chip label={tr('Premium')} tone="tint" /> : null}
              </View>
              <Text style={[t.caption, { color: c.textMuted }]}>
                {MODULE_META[key].description}
              </Text>
            </View>
            <Toggle
              value={settings.modules[key] && moduleAllowed(key, entitled)}
              onChange={(v) => {
                const feature = MODULE_FEATURE[key];
                if (v && feature && !requirePremium(feature)) return;
                void (async () => {
                  // Switching Blocks or Strict off must not end a strict block early.
                  if (!v && (await refuseStrictModuleOff(key))) return;
                  await settings.setModule(key, v);
                  await syncNativeWatchLists();
                })();
              }}
              label={MODULE_META[key].title}
            />
          </View>
        ))}
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>{tr('How firm should ScreenLimit be?')}</Text>

        <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Scroll control')}</Text>
        <Segmented
          options={(['gentle', 'balanced', 'strict'] as Firmness[]).map((f) => ({
            value: f,
            label: FIRMNESS_META[f].label,
          }))}
          value={settings.firmness.scroll}
          onChange={(v) => void settings.setFirmness('scroll', v)}
        />

        {FEATURES.ai ? (
          <>
            <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Think first')}</Text>
            <Segmented
              options={(['gentle', 'balanced', 'strict'] as Firmness[]).map((f) => ({
                value: f,
                label: FIRMNESS_META[f].label,
              }))}
              value={settings.firmness.ai}
              onChange={(v) => void settings.setFirmness('ai', v)}
            />
          </>
        ) : null}

        <Text style={[t.caption, { color: c.textMuted }]}>
          {tr('Gentle = short pause, easy to skip · Balanced = pause + question · Strict = longer pause, hold to open')}
        </Text>
      </GlassCard>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.base,
    paddingVertical: space.md,
    minHeight: 64,
  },
  rowText: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  card: { gap: space.sm },
});
