import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { MAKES_ROOM } from '@/config/phone';
import { tr } from '@/i18n';
import { spokenName } from '@/lib/appName';
import { answersTo, selectedMinutes, splitTop, type RankedApp } from '@/lib/appRanking';
import { formatMinutes } from '@/lib/format';
import { MIN_TOUCH, space, useTheme } from '@/theme';

import AppIcon from './AppIcon';
import AppName from './AppName';
import GlassCard from './GlassCard';
import Icon from './Icon';
import { Toggle } from './Primitives';

/**
 * AK4 (Geoff, 2026-10-13): the apps as one calm list by time, no groups to
 * open. The apps that pull most stand on top with a switch, numbered; the rest
 * fold away under "Show N apps you hardly use". A search finds any app.
 */
export default function RankedAppList({
  apps,
  selected,
  onToggle,
  measured = true,
  trailing,
  note = true,
  folds = true,
}: {
  apps: RankedApp[];
  selected: ReadonlySet<string>;
  onToggle: (packageName: string) => void;
  /** False without usage access: no "hardly used" under every app. */
  measured?: boolean;
  /** Something to show instead of the switch for one app (a "Resting" chip). */
  trailing?: (app: RankedApp) => React.ReactNode;
  /** The line about chat and e-mail under the list. */
  note?: boolean;
  /** False when every app here was picked by hand: then none is folded away. */
  folds?: boolean;
}) {
  const { c, t } = useTheme();
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');

  const { top, rest } = useMemo(() => (folds ? splitTop(apps, selected) : { top: apps, rest: [] }), [apps, selected, folds]);
  const most = Math.max(1, ...apps.map((a) => a.dailyMinutes));
  const total = selectedMinutes(apps, selected);
  const found = query.trim() ? [...top, ...rest].filter((a) => answersTo(a, query)) : null;

  return (
    <View style={styles.wrap}>
      <View style={styles.summary}>
        <Text style={[t.heading, { flex: 1, fontSize: 15, color: c.textPrimary }]}>{tr('{n} on', { n: selected.size })}</Text>
        {total > 0 ? (
          <Text style={[t.heading, { fontSize: 15, color: c.accent }]}>{tr('{time} a day', { time: formatMinutes(total) })}</Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('Search apps')}
          accessibilityState={{ expanded: searching }}
          onPress={() => {
            setSearching((v) => !v);
            setQuery('');
          }}
          style={[styles.searchButton, { borderColor: c.glassBorder, backgroundColor: c.glassSoft }]}
        >
          <Icon name={searching ? 'close' : 'search'} size={18} color={c.textPrimary} />
        </Pressable>
      </View>

      {searching ? (
        <TextInput
          autoFocus
          accessibilityLabel={tr('Search apps')}
          value={query}
          onChangeText={setQuery}
          placeholder={tr('Search apps')}
          placeholderTextColor={c.textMuted}
          autoCorrect={false}
          returnKeyType="search"
          style={[t.body, styles.search, { color: c.textPrimary, borderColor: c.glassBorder, backgroundColor: c.glassSoft }]}
        />
      ) : null}

      <GlassCard padded={false} style={styles.card}>
        {found ? (
          found.length > 0 ? (
            found.map((app) => <Row key={app.packageName} app={app} rank={null} on={selected.has(app.packageName)} most={most} measured={measured} trailing={trailing} onToggle={onToggle} />)
          ) : (
            <Text style={[t.body, styles.empty, { color: c.textSecondary }]}>{tr('No app with that name on this phone.')}</Text>
          )
        ) : (
          <>
            {top.map((app, i) => (
              <Row key={app.packageName} app={app} rank={i + 1} on={selected.has(app.packageName)} most={most} measured={measured} trailing={trailing} onToggle={onToggle} />
            ))}
            {open ? rest.map((app) => <Row key={app.packageName} app={app} rank={null} on={selected.has(app.packageName)} most={most} measured={measured} trailing={trailing} onToggle={onToggle} />) : null}
            {rest.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                onPress={() => setOpen((v) => !v)}
                style={[styles.more, { borderTopColor: c.hairline }, MAKES_ROOM && { paddingHorizontal: space.base }]}
              >
                <Text style={[t.button, { fontSize: 15, color: c.link }, MAKES_ROOM]}>
                  {open ? tr('Hide the apps you hardly use') : tr('Show {n} apps you hardly use', { n: rest.length })}
                </Text>
                <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
                  <Icon name="chevDown" size={18} color={c.link} />
                </View>
              </Pressable>
            ) : null}
          </>
        )}
      </GlassCard>

      {note ? (
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {tr('Chat, e-mail and calls are never switched on for you.')}
        </Text>
      ) : null}
    </View>
  );
}

function Row({
  app,
  rank,
  on,
  most,
  measured,
  trailing,
  onToggle,
}: {
  app: RankedApp;
  rank: number | null;
  on: boolean;
  most: number;
  measured: boolean;
  trailing?: (app: RankedApp) => React.ReactNode;
  onToggle: (packageName: string) => void;
}) {
  const { c, t } = useTheme();
  const m = app.dailyMinutes;
  const spoken = spokenName(app.packageName, app.label);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={m > 0 ? `${spoken}, ${tr('{time} a day', { time: formatMinutes(m) })}` : spoken}
      onPress={() => onToggle(app.packageName)}
      style={[styles.row, { borderTopColor: c.hairline }]}
    >
      {rank !== null ? <Text style={[t.caption, styles.rank, { color: c.textMuted }]}>{rank}</Text> : null}
      <AppIcon packageName={app.packageName} label={app.label} size={40} />
      <View style={{ flex: 1, gap: 5 }}>
        <AppName packageName={app.packageName} label={app.label} numberOfLines={1} style={[t.heading, { fontSize: 16, color: c.textPrimary }]} />
        {measured ? (
        <View style={styles.usage}>
          {m > 0 ? <View style={[styles.bar, { width: `${Math.max(3, (m / most) * 50)}%`, backgroundColor: c.violet, opacity: on ? 1 : 0.6 }]} /> : null}
          <Text numberOfLines={1} style={[t.caption, { flexShrink: 0, color: c.textSecondary }]}>
            {m > 0 ? formatMinutes(m) : tr('hardly used')}
          </Text>
        </View>
        ) : null}
      </View>
      {trailing?.(app) ?? (
        <View pointerEvents="none">
          <Toggle value={on} onChange={() => undefined} label={spoken} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  searchButton: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  search: { minHeight: MIN_TOUCH, borderWidth: 1, borderRadius: MIN_TOUCH / 2, paddingHorizontal: space.base, paddingVertical: 10 },
  card: { borderRadius: 22, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingHorizontal: space.base, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  rank: { width: 16, textAlign: 'center' },
  usage: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bar: { height: 5, borderRadius: 3 },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, minHeight: 52, borderTopWidth: StyleSheet.hairlineWidth },
  empty: { padding: space.base },
});
