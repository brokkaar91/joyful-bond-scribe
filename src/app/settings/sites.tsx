import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AccessibilityNotice, AppIcon, GlassCard, Icon, SettingsScreen, SiteGuardCard, Toggle, useNeedsAccessibility, useOnShow } from '@/components';
import { FEATURES, SITE_GUARD_ENABLED } from '@/config/features';
import { getSetting, setSetting } from '@/db/repositories';
import { tr } from '@/i18n';
import { normalizeSite, SITE_SUGGESTIONS } from '@/lib/sites';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { requirePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, space, useTheme } from '@/theme';

/**
 * Websites: the user's own block list, plus the AI-sites switch. Only the
 * address in the browser is read, and only while there is something here.
 */
export default function Sites() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const [sites, setSites] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  useOnShow(
    useCallback(() => {
      void getSetting<string[]>('blockedSites', []).then(setSites);
    }, []),
  );

  async function save(next: string[]) {
    setSites(next);
    await setSetting('blockedSites', next);
    await syncNativeWatchLists();
  }

  function add(input: string) {
    if (!requirePremium('websites')) return;
    const site = normalizeSite(input);
    if (!site) {
      setError(tr('That doesn’t look like a website address, like reddit.com'));
      return;
    }
    setError(null);
    setDraft('');
    if (!sites.includes(site)) void save([...sites, site]);
    // Adding a site means "block it": a list that blocks nothing is a dead end.
    if (!settings.isModuleOn('websites')) void settings.setModule('websites', true).then(() => syncNativeWatchLists());
  }

  const suggestions = SITE_SUGGESTIONS.filter((s) => !sites.includes(s));
  const websitesOn = settings.isModuleOn('websites');
  const needsAccessibility = useNeedsAccessibility();

  return (
    <SettingsScreen help="websites" backLabel={tr('Rules')} title={tr('Websites')} subtitle={tr('Close websites in your browser. We call that a Site block.')}>
      {SITE_GUARD_ENABLED ? <SiteGuardCard /> : null}
      {needsAccessibility && (websitesOn || settings.isModuleOn('browserAi')) ? (
        <AccessibilityNotice feature={tr('Site block')} />
      ) : null}
      <GlassCard style={[styles.row, styles.card]}>
        <Icon name="globe" size={22} color={c.link} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Site block')}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {websitesOn ? tr('The sites below are blocked in your browser.') : tr('Off — the list is kept, nothing is blocked.')}
          </Text>
        </View>
        <Toggle
          value={websitesOn}
          label={tr('Site block')}
          onChange={(v) => {
            if (v && !requirePremium('websites')) return;
            void settings.setModule('websites', v).then(() => syncNativeWatchLists());
          }}
        />
      </GlassCard>

      <GlassCard style={[styles.card, { opacity: websitesOn ? 1 : 0.55 }]}>
        <Text nativeID="add-site" style={[t.heading, { color: c.textPrimary }]}>{tr('Block a website')}</Text>
        <View style={styles.row}>
          <TextInput
            accessibilityLabelledBy="add-site"
            value={draft}
            onChangeText={(v) => {
              setDraft(v);
              setError(null);
            }}
            onSubmitEditing={() => add(draft)}
            placeholder="reddit.com"
            placeholderTextColor={c.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            returnKeyType="done"
            style={[t.body, styles.input, { color: c.textPrimary, borderColor: c.glassBorder }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('Add website')}
            onPress={() => add(draft)}
            style={[styles.addBtn, { backgroundColor: c.accent }]}
          >
            <Icon name="plus" size={20} color={c.textOnAccent} strokeWidth={2.4} />
          </Pressable>
        </View>
        {error ? (
          <Text accessibilityLiveRegion="polite" style={[t.caption, { color: c.amber }]}>{error}</Text>
        ) : null}
        {suggestions.length > 0 ? (
          <View style={styles.templates}>
            {suggestions.map((s) => (
              <Pressable
                key={s}
                accessibilityRole="button"
                accessibilityLabel={tr('Block {site}', { site: s })}
                onPress={() => add(s)}
                style={[styles.siteChip, { backgroundColor: c.glass, borderColor: c.glassBorder }]}
              >
                <Icon name="plus" size={14} color={c.accent} strokeWidth={2.4} />
                <Text style={[t.button, { fontSize: 14, color: c.textPrimary }]}>{s}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </GlassCard>

      {sites.length > 0 ? (
        <GlassCard padded={false} style={styles.siteList}>
          {sites.map((site, i) => (
            <View key={site} style={[styles.siteRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline }]}>
              <AppIcon packageName="" label={site} size={36} site />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[t.heading, { color: c.textPrimary }]}>{site}</Text>
                <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Always · every browser listed below')}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr('Stop blocking {site}', { site })}
                onPress={() => void save(sites.filter((x) => x !== site))}
                style={styles.remove}
              >
                <Icon name="close" size={18} color={c.textSecondary} />
              </Pressable>
            </View>
          ))}
        </GlassCard>
      ) : null}

      {FEATURES.browserAi ? (
      <GlassCard style={[styles.row, styles.card]}>
        <Icon name="bulb" size={22} color="#D8B4FE" />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('AI sites in your browser')}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {tr('ChatGPT, Gemini and others get the same Think first question as the apps.')}
          </Text>
        </View>
        <Toggle
          value={settings.isModuleOn('browserAi')}
          label={tr('Think first on AI sites')}
          onChange={(v) => {
            if (v && !requirePremium('browserAi')) return;
            void settings.setModule('browserAi', v).then(() => syncNativeWatchLists());
          }}
        />
      </GlassCard>
      ) : null}

      <View style={[styles.row, { alignItems: 'flex-start' }]}>
        <Icon name="eye" size={16} color={c.textSecondary} />
        <Text style={[t.caption, { flex: 1, color: c.textSecondary }]}>
          {tr('To do this, ScreenLimit reads only the address in Chrome, Samsung Internet, Firefox, Brave and Edge — never the page — and only while something is on this list. It never leaves your phone.')}
        </Text>
      </View>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, borderRadius: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  templates: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  siteChip: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: 14,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  input: { flex: 1, minHeight: MIN_TOUCH, borderWidth: 1, borderRadius: 14, paddingHorizontal: space.md },
  addBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  siteList: { paddingHorizontal: space.base, borderRadius: 22 },
  siteRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64 },
  remove: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
});
