import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, Icon, PrimaryButton, SettingsScreen } from '@/components';
import { manualArticles, manualChapters, searchManual, type ManualArticle } from '@/data/manual';
import { tr, trCount } from '@/i18n';
import { MIN_TOUCH, space, useTheme } from '@/theme';

function openArticle(a: ManualArticle) {
  router.push({ pathname: '/help/[chapter]/[article]', params: { chapter: a.chapterId, article: a.id } });
}

/**
 * The help centre (Geoff, 2026-10-04: HM1). Every feature, step by step, from
 * src/data/manual.json, with a search box and a tutorial that walks through
 * the whole manual article by article. Works offline.
 */
export default function HelpIndex() {
  const { c, t } = useTheme();
  const [query, setQuery] = useState('');
  const chapters = manualChapters();
  const results = useMemo(() => searchManual(query), [query]);
  const searching = query.trim().length > 0;
  const first = manualArticles()[0];

  return (
    <SettingsScreen backLabel={tr('Settings')} title={tr('How ScreenLimit works')} subtitle={tr('Every feature, step by step. Works offline.')}>
      <View style={[styles.search, { borderColor: c.glassBorder, backgroundColor: c.glass }]}>
        <Icon name="search" size={18} color={c.textMuted} />
        <TextInput
          accessibilityLabel={tr('Search the manual')}
          value={query}
          onChangeText={setQuery}
          placeholder={tr('Search the manual')}
          placeholderTextColor={c.textMuted}
          autoCorrect={false}
          returnKeyType="search"
          style={[t.body, styles.searchInput, { color: c.textPrimary }]}
        />
        {searching ? (
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Clear search')} onPress={() => setQuery('')} hitSlop={10}>
            <Icon name="close" size={18} color={c.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {searching ? (
        results.length > 0 ? (
          <GlassCard style={styles.list}>
            <Text accessibilityLiveRegion="polite" style={[t.label, { color: c.textMuted }]}>
              {trCount(results.length, '{n} article', '{n} articles')}
            </Text>
            {results.map((a) => {
              const chapter = chapters.find((ch) => ch.id === a.chapterId);
              return (
                <Pressable
                  key={a.key}
                  accessibilityRole="button"
                  onPress={() => openArticle(a)}
                  style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{a.title}</Text>
                    <Text style={[t.caption, { color: c.textMuted }]}>{chapter?.title ?? ''}</Text>
                  </View>
                  <Icon name="chev" size={16} color={c.textMuted} />
                </Pressable>
              );
            })}
          </GlassCard>
        ) : (
          <Text accessibilityLiveRegion="polite" style={[t.body, { color: c.textSecondary }]}>
            {tr('Nothing found for “{query}”. Try another word, or browse the chapters.', { query: query.trim() })}
          </Text>
        )
      ) : (
        <>
          <GlassCard style={[styles.tour, { borderColor: c.accentBorder }]}>
            <View style={styles.row}>
              <View style={[styles.tile, { backgroundColor: c.accentTint }]}>
                <Icon name="play" size={20} color={c.accent} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[t.heading, { color: c.textPrimary }]}>{tr('The full tutorial')}</Text>
                <Text style={[t.caption, { color: c.textSecondary }]}>
                  {tr('From setting up to locking a site: every article in order, with “Next” at the bottom.')}
                </Text>
              </View>
            </View>
            {first ? <PrimaryButton label={tr('Start the tutorial')} onPress={() => openArticle(first)} /> : null}
          </GlassCard>

          <GlassCard style={styles.list}>
            {chapters.map((ch) => (
              <Pressable
                key={ch.id}
                accessibilityRole="button"
                accessibilityLabel={tr('Chapter {n}: {title}. {sub}', { n: ch.n, title: ch.title, sub: ch.sub })}
                onPress={() => router.push({ pathname: '/help/[chapter]', params: { chapter: ch.id } })}
                style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
              >
                <View style={[styles.tile, { backgroundColor: c.glass }]}>
                  <Icon name={ch.icon} size={18} color={c.accent} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{ch.title}</Text>
                  <Text style={[t.caption, { color: c.textMuted }]}>{ch.sub}</Text>
                </View>
                <Text style={[t.caption, { color: c.textMuted }]}>{ch.n}</Text>
              </Pressable>
            ))}
          </GlassCard>
        </>
      )}
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: MIN_TOUCH,
    paddingHorizontal: space.md,
    borderRadius: 16,
    borderWidth: 1,
  },
  searchInput: { flex: 1, minHeight: MIN_TOUCH, paddingVertical: 0 },
  tour: { gap: space.md },
  list: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 },
  tile: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
