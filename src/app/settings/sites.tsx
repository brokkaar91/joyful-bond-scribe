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
    const site = normalizeSite(input);
    if (!site) {
      setError(tr('That doesn’t look like a website address, like reddit.com'));
      return;
    }
    setError(null);
    setDraft('');
    if (!sites.includes(site)) void save([...sites, site]);
    // Adding a site means "close it": a list that closes nothing is a dead end.
    if (!settings.isModuleOn('websites')) void settings.setModule('websites', true).then(() => syncNativeWatchLists());
  }

  const suggestions = SITE_SUGGESTIONS.filter((s) => !sites.includes(s));
  const websitesOn = settings.isModuleOn('websites');
  const needsAccessibility = useNeedsAccessibility();

  return (
    <SettingsScreen backLabel={tr('Today')} title={tr('Websites that stay closed')} subtitle={tr('In your browser, all day long.')}>
      {SITE_GUARD_ENABLED ? <SiteGuardCard /> : null}
      {needsAccessibility && (websitesOn || settings.isModuleOn('browserAi')) ? (
        <AccessibilityNotice feature={tr('Closing websites')} />
      ) : null}
      <GlassCard style={[styles.row, styles.card]}>
        <Icon name="globe" size={22} color={c.link} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Your own list')}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {websitesOn ? tr('These websites are closed.') : tr('Off. The list is kept, and nothing is closed.')}
          </Text>
        </View>
        <Toggle
          value={websitesOn}
          label={tr('Your own list')}
          onChange={(v) => {
            void settings.setModule('websites', v).then(() => syncNativeWatchLists());
          }}
        />
      </GlassCard>

      <GlassCard style={[styles.card, { opacity: websitesOn ? 1 : 0.55 }]}>
        <Text nativeID="add-site" style={[t.heading, { color: c.textPrimary }]}>{tr('Close a website')}</Text>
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
            style={({ pressed }) => [styles.addBtn, { backgroundColor: c.lime, borderColor: c.ink, borderBottomColor: c.limeEdge, opacity: pressed ? 0.7 : 1 }]}
          >
            <Icon name="plus" size={22} color={c.textOnAccent} strokeWidth={3} />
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
                accessibilityLabel={tr('Close {site}', { site: s })}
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
            <View key={site} style={[styles.siteRow, i > 0 && { borderTopWidth: 2, borderTopColor: c.hairline }]}>
              <AppIcon packageName="" label={site} size={36} site />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[t.heading, { color: c.textPrimary }]}>{site}</Text>
                <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Closed all day')}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr('Open {site} again', { site })}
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
          {tr('To do this, Turtle Mode reads only the address in Chrome, Samsung Internet, Firefox, Brave and Edge — never the page — and only while something is on this list. It never leaves your phone.')}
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
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  input: { flex: 1, minHeight: 52, borderWidth: 2, borderRadius: 16, paddingHorizontal: space.md },
  addBtn: { width: 52, height: 52, borderRadius: 16, borderWidth: 2.5, borderBottomWidth: 5, alignItems: 'center', justifyContent: 'center' },
  siteList: { paddingHorizontal: space.base, borderRadius: 22 },
  siteRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingVertical: space.sm },
  remove: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
});
