import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BottomSheet, Icon, type IconName } from '@/components';
import { tr } from '@/i18n';
import { RULE_ON, type Rule } from '@/lib/deal';
import { formatHour } from '@/lib/format';
import { MIN_TOUCH, space, useTheme } from '@/theme';

import { WORD_COLOR } from './words';

export type Addable = Rule | 'instead';

/** What each rule does, in one line. */
function about(rule: Addable): { icon: IconName; name: string; text: string } {
  switch (rule) {
    case 'from':
      return { icon: 'moon', name: tr('Not after {time}', { time: formatHour(RULE_ON.from!) }), text: tr('Closed in the evening, until the next morning.') };
    case 'early':
      return { icon: 'clock', name: tr('Not before {time}', { time: formatHour(RULE_ON.early!) }), text: tr('First wake up, then scroll.') };
    case 'times':
      return { icon: 'eye', name: tr('At most {n} times a day', { n: RULE_ON.times! }), text: tr('For when you keep having a quick look.') };
    case 'longer':
      return { icon: 'shield', name: tr('The shield takes longer each time'), text: tr('First 8 counts, then 16, then 24.') };
    case 'lock':
      return { icon: 'lock', name: tr('Used up is used up'), text: tr('No extra minutes. Only the emergency button.') };
    case 'instead':
      return { icon: 'star', name: tr('Then I’ll …'), text: tr('Your shield says what you’d rather do.') };
  }
}

/**
 * Behind the + (Geoff, 2026-12-27): the rules someone can add to the two lines
 * everyone has. One at a time, and it becomes a line of the sentence.
 */
export default function RuleSheet({ visible, rules, onAdd, onClose }: { visible: boolean; /** The ones that are not in the sentence yet. */ rules: Addable[]; onAdd: (rule: Addable) => void; onClose: () => void }) {
  const { c, t } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text accessibilityRole="header" style={[t.title, { fontSize: 24, lineHeight: 30, color: c.textPrimary }]}>{tr('Which rule fits you?')}</Text>
      <View style={styles.list}>
        {rules.map((rule) => {
          const { icon, name, text } = about(rule);
          return (
            <Pressable
              key={rule}
              accessibilityRole="button"
              accessibilityLabel={`${tr('Add')}: ${name}. ${text}`}
              onPress={() => onAdd(rule)}
              style={({ pressed }) => [styles.rule, { borderColor: c.glassBorder, backgroundColor: c.glass, opacity: pressed ? 0.7 : 1 }]}
            >
              <Icon name={icon} size={22} color={WORD_COLOR[rule]} />
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={[t.bodyMedium, { fontSize: 16, lineHeight: 21, color: c.textPrimary }]}>{name}</Text>
                <Text style={[t.caption, { fontSize: 14, lineHeight: 19, color: c.textSecondary }]}>{text}</Text>
              </View>
              <View style={[styles.plus, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
                <Icon name="plus" size={18} color={c.textPrimary} strokeWidth={2.4} />
              </View>
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  rule: { minHeight: MIN_TOUCH + 16, flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderRadius: 18, paddingHorizontal: space.md, paddingVertical: space.sm },
  plus: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
