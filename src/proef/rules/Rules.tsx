import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, Icon, PrimaryButton, ScreenBackground, TAB_BAR_HEIGHT } from '@/components';
import { tr, trCount } from '@/i18n';
import { SCHEDULE_TEMPLATES, TEMPLATE_ORDER, daysLabel } from '@/lib/deepPause';
import { formatHours } from '@/lib/format';
import { activeSchedules, canAddSchedule } from '@/lib/premium';
import { appSummary } from '@/lib/rules';
import { requirePremium } from '@/store/premium';
import { useVersion } from '@/store/trial';
import { space, useTheme } from '@/theme';

import BackToToday from '../BackToToday';
import { Group, GroupLabel, Row } from '../ui/Rows';
import Sheet from '../ui/Sheet';
import { useNow } from '../useNow';
import Steps from './Steps';

/** Version Regels (docs/PROEF.md §4): everything you can set about your apps, in three steps. */
export default function Rules() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const simple = useVersion() === 'simple';
  const [adding, setAdding] = useState(false);
  const running = activeSchedules(now.schedules, now.entitled);

  function block(params: Record<string, string>) {
    if (!canAddSchedule(now.schedules.length, now.entitled) && !requirePremium('schedules')) return;
    setAdding(false);
    router.push({ pathname: '/settings/block-editor', params });
  }

  return (
    <ScreenBackground>
      <View style={styles.fill} importantForAccessibility={adding ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={adding}>
        <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.base, paddingBottom: insets.bottom + (simple ? 0 : TAB_BAR_HEIGHT) + space.xl }]}>
          <BackToToday />
          <View style={{ gap: 4 }}>
            <Text accessibilityRole="header" style={[t.title, { fontSize: 28, lineHeight: 33, color: c.textPrimary }]}>{tr('Your rules')}</Text>
            <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
              {now.ready && now.rows.length === 0 ? tr('Which app takes your time? Choose it, and ScreenLimit does the rest.') : tr('This is what happens when you open one of these apps.')}
            </Text>
          </View>
          {!now.ready ? null : now.rows.length === 0 ? (
            <PrimaryButton label={tr('Choose apps')} onPress={() => router.push('/settings/apps')} />
          ) : (
            <>
              <Group glass>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${tr('Your apps')}, ${trCount(now.rows.length, '{n} app', '{n} apps')}`}
                  onPress={() => router.push('/settings/apps')}
                  style={({ pressed }) => [styles.apps, pressed && { opacity: 0.7 }]}
                >
                  {now.rows.slice(0, 5).map((r) => (
                    <AppIcon key={r.packageName} packageName={r.packageName} label={r.label} size={30} />
                  ))}
                  <Text style={[t.heading, { flex: 1, textAlign: 'right', color: c.link }]}>{trCount(now.rows.length, '{n} app', '{n} apps')}</Text>
                  <Icon name="chev" size={18} color={c.textMuted} />
                </Pressable>
              </Group>
              <Steps now={now} onNew={() => setAdding(true)} />
              <GroupLabel>{tr('Per app')}</GroupLabel>
              <Group glass>
                {now.rows.map((r) => (
                  <Row
                    key={r.packageName}
                    title={r.label}
                    detail={appSummary(r, running, now.now)}
                    leading={<AppIcon packageName={r.packageName} label={r.label} size={36} />}
                    chevron
                    onPress={() => (r.resting ? void requirePremium('apps') : router.push({ pathname: '/proef/app', params: { package: r.packageName } } as never))}
                  />
                ))}
              </Group>
            </>
          )}
        </ScrollView>
      </View>
      {adding ? (
        <Sheet title={tr('New block')} subtitle={tr('For everything that has to stay closed')} bottom={simple ? 0 : TAB_BAR_HEIGHT} onClose={() => setAdding(false)}>
          <Group>
            <Row title={tr('At set times')} detail={tr('Like bedtime, work or school')} leading={<Icon name="cal" size={24} color={c.link} />} chevron onPress={() => block({})} />
            <Row title={tr('All day')} detail={tr('Apps that stay closed altogether')} leading={<Icon name="lock" size={24} color={c.link} />} chevron onPress={() => block({ allDay: '1' })} />
            <Row
              title={tr('A website')}
              detail={tr('Closed in your browser')}
              leading={<Icon name="globe" size={24} color={c.link} />}
              chevron
              onPress={() => {
                setAdding(false);
                router.push('/proef/sites' as never);
              }}
            />
          </Group>
          <GroupLabel>{tr('Ready to use')}</GroupLabel>
          <Group>
            {TEMPLATE_ORDER.map((key) => {
              const tpl = SCHEDULE_TEMPLATES[key];
              return (
                <Row
                  key={key}
                  title={tpl.label}
                  detail={`${daysLabel(tpl.days)}, ${formatHours(tpl.fromHour, tpl.toHour)}`}
                  leading={<Icon name={tpl.icon} size={24} color={c.violetText} />}
                  chevron
                  onPress={() => block({ template: key })}
                />
              );
            })}
          </Group>
        </Sheet>
      ) : null}
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: space.lg, gap: space.base },
  apps: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14 },
});
