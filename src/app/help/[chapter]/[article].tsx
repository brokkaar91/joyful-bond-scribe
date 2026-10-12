import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';

import { ChapterBar, GlassButton, GlassCard, PrimaryButton, SettingsScreen, TextButton } from '@/components';
import { manualArticle, manualArticles, manualChapter, neighbours, type ManualArticle } from '@/data/manual';
import { tr } from '@/i18n';
import { space, useTheme } from '@/theme';

function go(a: ManualArticle) {
  router.replace({ pathname: '/help/[chapter]/[article]', params: { chapter: a.chapterId, article: a.id } });
}

/**
 * One article of the manual (HM1b): numbered steps, "Good to know", a button
 * that takes you straight to the feature, and "Next" to follow the whole
 * manual as a tutorial.
 */
export default function HelpArticle() {
  const { c, t } = useTheme();
  const params = useLocalSearchParams<{ chapter: string; article: string }>();
  const key = `${params.chapter ?? ''}/${params.article ?? ''}`;
  const article = manualArticle(key);
  const chapter = manualChapter(params.chapter ?? '');

  if (!article || !chapter) {
    return (
      <SettingsScreen backLabel={tr('How ScreenLimit works')} title={tr('Not found')}>
        <TextButton label={tr('Back to the manual')} onPress={() => router.replace('/help')} />
      </SettingsScreen>
    );
  }

  const all = manualArticles();
  const position = all.findIndex((a) => a.key === article.key) + 1;
  const { prev, next } = neighbours(article.key);

  return (
    <SettingsScreen backLabel={chapter.title} title={article.title}>
      <ChapterBar current={chapter.id} />
      <Text style={[t.label, { color: c.accent }]}>
        {tr('Chapter {n} · {title}', { n: chapter.n, title: chapter.title })}
      </Text>
      {article.premium ? (
        <View style={[styles.badge, { backgroundColor: c.violetTint }]}>
          <Text style={[t.caption, { fontWeight: '700', color: c.textPrimary }]}>Premium</Text>
        </View>
      ) : null}
      <Text style={[t.body, { fontSize: 16, lineHeight: 24, color: c.textSecondary }]}>{article.intro}</Text>

      <View style={styles.steps}>
        {article.steps.map((step, i) => (
          <View key={step.title} style={styles.step}>
            <View style={[styles.num, { backgroundColor: c.accentTint }]}>
              <Text style={[t.caption, { fontWeight: '800', color: c.accent }]}>{i + 1}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text accessibilityRole="header" style={[t.heading, { color: c.textPrimary }]}>{step.title}</Text>
              <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>{step.text}</Text>
            </View>
          </View>
        ))}
      </View>

      {article.tips.length > 0 ? (
        <GlassCard style={styles.tips}>
          <Text style={[t.label, { color: c.textMuted }]}>{tr('Good to know')}</Text>
          {article.tips.map((tip) => (
            <Text key={tip} style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textPrimary }]}>{tip}</Text>
          ))}
        </GlassCard>
      ) : null}

      {article.try ? <PrimaryButton label={article.try.label} onPress={() => router.push(article.try!.route as Href)} /> : null}

      <View style={[styles.nav, { borderTopColor: c.glassBorder }]}>
        <Text style={[t.caption, { color: c.textMuted, textAlign: 'center' }]}>
          {tr('Tutorial · {n} of {total}', { n: position, total: all.length })}
        </Text>
        {next ? (
          <GlassButton label={tr('Next: {title}', { title: next.title })} onPress={() => go(next)} />
        ) : (
          <GlassButton label={tr('Back to the manual')} onPress={() => router.navigate('/help')} />
        )}
        {prev ? <TextButton label={tr('Previous: {title}', { title: prev.title })} onPress={() => go(prev)} /> : null}
      </View>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  steps: { gap: space.lg },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  num: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  tips: { gap: space.sm },
  nav: { gap: space.sm, paddingTop: space.lg, borderTopWidth: 1, marginTop: space.sm },
});
