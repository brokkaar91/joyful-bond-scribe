import React, { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { manualChapters, type ManualChapter } from '@/data/manual';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import { GlassButton, TextButton } from './Buttons';
import Icon from './Icon';

function openChapter(id: string) {
  router.replace({ pathname: '/help/[chapter]', params: { chapter: id } });
}

/**
 * Every chapter of the manual in one row you can swipe through (Geoff,
 * 2026-10-12: "no easy way to scroll through the chapters"). The chapter you
 * are in is lit and scrolled into view; tap another to jump there.
 */
export function ChapterBar({ current }: { current: string }) {
  const { c, t } = useTheme();
  const chapters = manualChapters();
  const scroll = useRef<ScrollView>(null);
  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.bar}
      accessibilityRole="tablist"
      accessibilityLabel={tr('Chapters')}
    >
      {chapters.map((ch) => {
        const on = ch.id === current;
        return (
          <Pressable
            key={ch.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={tr('Chapter {n} · {title}', { n: ch.n, title: ch.title })}
            onLayout={on ? (e) => scroll.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - 24), animated: false }) : undefined}
            onPress={() => (on ? undefined : openChapter(ch.id))}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: on ? c.accentTint : c.glass,
                borderColor: on ? c.accentBorder : c.glassBorder,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Icon name={ch.icon} size={16} color={on ? c.accent : c.textSecondary} />
            <Text style={[t.caption, { fontWeight: on ? '700' : '500', color: on ? c.textPrimary : c.textSecondary }]}>
              {ch.n}. {ch.title}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Under a chapter: straight on to the next chapter, or back to the one before. */
export function ChapterPager({ chapter }: { chapter: ManualChapter }) {
  const { c } = useTheme();
  const chapters = manualChapters();
  const i = chapters.findIndex((ch) => ch.id === chapter.id);
  const prev = i > 0 ? chapters[i - 1] : null;
  const next = i >= 0 && i < chapters.length - 1 ? chapters[i + 1] : null;
  return (
    <View style={[styles.pager, { borderTopColor: c.glassBorder }]}>
      {next ? (
        <GlassButton label={tr('Next chapter: {title}', { title: next.title })} onPress={() => openChapter(next.id)} />
      ) : (
        <GlassButton label={tr('Back to the manual')} onPress={() => router.navigate('/help')} />
      )}
      {prev ? <TextButton label={tr('Previous chapter: {title}', { title: prev.title })} onPress={() => openChapter(prev.id)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { gap: space.sm, paddingVertical: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: MIN_TOUCH,
    paddingHorizontal: 14,
    borderRadius: 24,
    borderWidth: 1,
  },
  pager: { gap: space.sm, paddingTop: space.lg, borderTopWidth: 1, marginTop: space.sm },
});
