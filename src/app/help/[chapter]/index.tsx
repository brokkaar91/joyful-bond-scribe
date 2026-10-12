import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { ChapterBar, ChapterPager, GlassCard, Icon, SettingsScreen, TextButton } from '@/components';
import { manualChapter } from '@/data/manual';
import { tr } from '@/i18n';
import { space, useTheme } from '@/theme';

/** One chapter of the manual (HM1): its articles, in reading order. */
export default function HelpChapter() {
  const { c, t } = useTheme();
  const params = useLocalSearchParams<{ chapter: string }>();
  const chapter = manualChapter(params.chapter ?? '');

  if (!chapter) {
    return (
      <SettingsScreen backLabel={tr('How ScreenLimit works')} title={tr('Not found')}>
        <TextButton label={tr('Back to the manual')} onPress={() => router.replace('/help')} />
      </SettingsScreen>
    );
  }

  return (
    <SettingsScreen backLabel={tr('How ScreenLimit works')} title={chapter.title} subtitle={chapter.sub}>
      <ChapterBar current={chapter.id} />
      <Text style={[t.label, { color: c.accent }]}>{tr('Chapter {n}', { n: chapter.n })}</Text>
      <GlassCard style={styles.list}>
        {chapter.articles.map((a, i) => (
          <Pressable
            key={a.key}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/help/[chapter]/[article]', params: { chapter: chapter.id, article: a.id } })}
            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
          >
            <View style={[styles.num, { backgroundColor: c.accentTint }]}>
              <Text style={[t.caption, { fontWeight: '800', color: c.accent }]}>{i + 1}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{a.title}</Text>
              <Text numberOfLines={2} style={[t.caption, { color: c.textMuted }]}>
                {a.premium ? `Premium · ${a.intro}` : a.intro}
              </Text>
            </View>
            <Icon name="chev" size={16} color={c.textMuted} />
          </Pressable>
        ))}
      </GlassCard>
      <ChapterPager chapter={chapter} />
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64 },
  num: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
