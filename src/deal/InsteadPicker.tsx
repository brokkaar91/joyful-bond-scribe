import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon, thud } from '@/components';
import { tr } from '@/i18n';
import { INSTEAD_KEYS, MOST_INSTEAD, OWN_MAX, insteadIcon, insteadWord, ownWords, withTyped } from '@/lib/instead';
import { MIN_TOUCH, space, useTheme } from '@/theme';

/**
 * What they do instead of their apps (@/lib/instead): tick a few, or add their own.
 * `typed` is kept by the screen, so that its big button can take it along (`withTyped`).
 */
export default function InsteadPicker({ chosen, onChange, typed, onType }: { chosen: string[]; onChange: (list: string[]) => void; typed: string; onType: (text: string) => void }) {
  const { c, t } = useTheme();
  /** Their own words that were ticked off while this is open: still there to tick on. */
  const [off, setOff] = useState<string[]>([]);
  const add = () => {
    onChange(withTyped(chosen, typed));
    onType('');
  };
  const all = [...chosen.filter((id) => ownWords(id) !== null), ...off.filter((id) => !chosen.includes(id)), ...INSTEAD_KEYS];
  return (
    <View style={{ gap: space.md }}>
      <View style={styles.chips}>
        {all.map((id) => {
          const on = chosen.includes(id);
          return (
            <Pressable
              key={id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={insteadWord(id)}
              onPress={() => {
                thud();
                if (on && ownWords(id) !== null) setOff((list) => [...new Set([...list, id])]);
                onChange(on ? chosen.filter((x) => x !== id) : [...chosen, id].slice(-MOST_INSTEAD));
              }}
              style={[styles.chip, { backgroundColor: on ? c.lime : c.glass, borderColor: on ? c.ink : c.glassBorder }]}
            >
              <Icon name={on ? 'check' : insteadIcon(id)} size={18} color={on ? c.textOnAccent : c.textSecondary} strokeWidth={on ? 3 : 2.2} />
              <Text style={[t.bodyMedium, { flexShrink: 1, color: on ? c.textOnAccent : c.textPrimary }]}>{insteadWord(id)}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={[styles.own, { borderColor: c.glassBorder, backgroundColor: c.glass }]}>
        <TextInput
          value={typed}
          onChangeText={onType}
          onSubmitEditing={add}
          maxLength={OWN_MAX}
          returnKeyType="done"
          placeholder={tr('Something of your own')}
          placeholderTextColor={c.textMuted}
          accessibilityLabel={tr('Something of your own')}
          style={[t.bodyMedium, styles.input, { color: c.textPrimary }]}
        />
        {typed.trim() ? (
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Add')} onPress={add} style={[styles.add, { backgroundColor: c.lime, borderColor: c.ink }]}>
            <Icon name="plus" size={20} color={c.textOnAccent} strokeWidth={3} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 18, borderWidth: 2, paddingHorizontal: 14 },
  own: { minHeight: 54, flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 2, paddingLeft: space.base, paddingRight: 6 },
  input: { flex: 1, minHeight: 48, paddingVertical: 0 },
  add: { width: 42, height: 42, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
