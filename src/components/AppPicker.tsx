import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { GROUP_META, groupApps, type AppGroupKey, type PickerApp } from '@/lib/appGroups';
import { formatMinutes } from '@/lib/format';
import { useAppIcons } from '@/store/icons';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import AppIcon from './AppIcon';
import GlassCard from './GlassCard';
import Icon from './Icon';

/**
 * Choosing apps, the same everywhere (Settings → Apps, onboarding, a block,
 * Strict mode): a search field, the apps in groups (Social media, Video &
 * music, Games…) that open and close, a tick for a whole group, and per app
 * a bar with how long it is used. The grouping is src/lib/appGroups.ts.
 */
export default function AppPicker({
  apps,
  selected,
  onToggle,
  onToggleGroup,
  minutes = {},
  minutesSuffix,
  trailing,
  open: initiallyOpen,
}: {
  apps: PickerApp[];
  selected: ReadonlySet<string>;
  onToggle: (app: PickerApp) => void;
  /** Tick or untick a whole group; left out, groups have no tick. */
  onToggleGroup?: (apps: PickerApp[], on: boolean) => void;
  /** Minutes per app (a daily average, or today), for the bars. */
  minutes?: Record<string, number>;
  /** "a day", "today": what the minutes mean. */
  minutesSuffix?: string;
  /** Something to show instead of the tick for one app (a "Resting" chip). */
  trailing?: (app: PickerApp) => React.ReactNode;
  /** Groups open at first; by default those with a chosen app, and Social media. */
  open?: AppGroupKey[];
}) {
  const { c, t } = useTheme();
  const categories = useAppIcons((s) => s.categories);
  const [query, setQuery] = useState('');
  const groups = useMemo(() => groupApps(apps, { categories, minutes, query }), [apps, categories, minutes, query]);
  const most = Math.max(1, ...apps.map((a) => minutes[a.packageName] ?? 0));

  const [openKeys, setOpenKeys] = useState<Set<AppGroupKey>>(() => {
    if (initiallyOpen) return new Set(initiallyOpen);
    const withChoice = groupApps(apps, { categories }).filter((g) => g.apps.some((a) => selected.has(a.packageName)));
    return new Set<AppGroupKey>(['social', ...withChoice.map((g) => g.key)]);
  });
  const searching = query.trim().length > 0;

  return (
    <View style={styles.wrap}>
      <View style={[styles.search, { borderColor: c.glassBorder, backgroundColor: c.glassSoft }]}>
        <Icon name="search" size={18} color={c.textMuted} />
        <TextInput
          accessibilityLabel={tr('Search apps')}
          value={query}
          onChangeText={setQuery}
          placeholder={tr('Search apps')}
          placeholderTextColor={c.textMuted}
          autoCorrect={false}
          returnKeyType="search"
          style={[t.body, styles.searchInput, { color: c.textPrimary }]}
        />
        {searching ? (
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Clear search')} onPress={() => setQuery('')} style={styles.clear}>
            <Icon name="close" size={16} color={c.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {groups.length === 0 ? (
        <Text style={[t.body, { color: c.textSecondary }]}>{tr('No app with that name on this phone.')}</Text>
      ) : null}

      {groups.map((group) => {
        const meta = GROUP_META[group.key];
        const isOpen = searching || openKeys.has(group.key);
        const chosen = group.apps.filter((a) => selected.has(a.packageName)).length;
        const all = chosen === group.apps.length;
        return (
          <GlassCard key={group.key} padded={false}>
            <View style={styles.head}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                accessibilityLabel={tr('{group}, {chosen} of {total} chosen', { group: meta.label, chosen, total: group.apps.length })}
                onPress={() =>
                  setOpenKeys((prev) => {
                    const next = new Set(prev);
                    if (next.has(group.key)) next.delete(group.key);
                    else next.add(group.key);
                    return next;
                  })
                }
                style={styles.headMain}
              >
                <View style={[styles.groupIcon, { backgroundColor: c.violetTint }]}>
                  <Icon name={meta.icon} size={20} color={c.violetText} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[t.heading, { fontSize: 17, color: c.textPrimary }]}>{meta.label}</Text>
                  <Text style={[t.caption, { color: c.textSecondary }]}>
                    {tr('{chosen} of {total} chosen', { chosen, total: group.apps.length })}
                  </Text>
                </View>
                <View style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }}>
                  <Icon name="chevDown" size={20} color={c.textSecondary} />
                </View>
              </Pressable>
              {onToggleGroup ? (
                <Tick
                  on={all}
                  partial={chosen > 0 && !all}
                  label={all ? tr('Untick all of {group}', { group: meta.label }) : tr('Tick all of {group}', { group: meta.label })}
                  onPress={() => onToggleGroup(group.apps, !all)}
                />
              ) : null}
            </View>

            {isOpen
              ? group.apps.map((app) => {
                  const m = minutes[app.packageName] ?? 0;
                  const on = selected.has(app.packageName);
                  const extra = trailing?.(app);
                  return (
                    <Pressable
                      key={app.packageName}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={m > 0 ? `${app.label}, ${formatMinutes(m)}` : app.label}
                      onPress={() => onToggle(app)}
                      style={[styles.row, { borderTopColor: c.hairline }]}
                    >
                      <AppIcon packageName={app.packageName} label={app.label} size={36} />
                      <View style={{ flex: 1, gap: 5 }}>
                        <Text numberOfLines={1} style={[t.bodyMedium, { color: c.textPrimary }]}>{app.label}</Text>
                        <View style={styles.usage}>
                          {m > 0 ? (
                            <View style={[styles.bar, { width: `${Math.max(4, (m / most) * 45)}%`, backgroundColor: c.violet }]} />
                          ) : null}
                          <Text numberOfLines={1} style={[t.caption, { flexShrink: 0, color: c.textMuted }]}>
                            {minutesSuffix ? `${formatMinutes(m)} ${minutesSuffix}` : formatMinutes(m)}
                          </Text>
                        </View>
                      </View>
                      {extra ?? <Tick on={on} decorative />}
                    </Pressable>
                  );
                })
              : null}
          </GlassCard>
        );
      })}
    </View>
  );

  function Tick({
    on,
    partial = false,
    label,
    onPress,
    decorative = false,
  }: {
    on: boolean;
    partial?: boolean;
    label?: string;
    onPress?: () => void;
    decorative?: boolean;
  }) {
    const box = (
      <View
        style={[
          styles.tick,
          { borderColor: on || partial ? c.accent : c.textMuted, backgroundColor: on ? c.accent : 'transparent' },
        ]}
      >
        {on ? <Icon name="check" size={16} color={c.textOnAccent} strokeWidth={2.6} /> : null}
        {partial ? <View style={[styles.partial, { backgroundColor: c.accent }]} /> : null}
      </View>
    );
    if (decorative) return box;
    return (
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: partial ? 'mixed' : on }} accessibilityLabel={label} onPress={onPress} style={styles.tickHit}>
        {box}
      </Pressable>
    );
  }
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: MIN_TOUCH, borderWidth: 1, borderRadius: MIN_TOUCH / 2, paddingHorizontal: space.base },
  searchInput: { flex: 1, paddingVertical: 10 },
  clear: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', marginRight: -space.md },
  head: { flexDirection: 'row', alignItems: 'center', paddingRight: space.sm },
  headMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingLeft: space.base, paddingVertical: space.sm },
  groupIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingHorizontal: space.base, paddingVertical: space.sm, borderTopWidth: 1 },
  usage: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bar: { height: 6, borderRadius: 3 },
  tickHit: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  tick: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  partial: { width: 10, height: 3, borderRadius: 2 },
});
