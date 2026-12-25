import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spotArticle, type HelpSpot } from '@/data/manual';
import { tr } from '@/i18n';
import { useDeal } from '@/store/deal';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { PrimaryButton, TextButton } from './Buttons';
import Icon from './Icon';
import useCloseWhenLeft from './useCloseWhenLeft';

/** How many steps the sheet shows before "Read it all". */
const SHEET_STEPS = 3;

/**
 * The (?) on a screen (Geoff, 2026-10-04: HM5). It opens a short sheet with
 * "how it works" in a few steps, from the same manual as the help centre, and
 * a link to the whole article there.
 */
export default function HelpButton({ spot }: { spot: HelpSpot }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const article = spotArticle(spot);
  // The manual is about the separate limits and blocks; one agreement per app has its own page (src/app/how.tsx).
  const deals = useDeal((s) => s.on);
  if (!article || deals) return null;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr('How this works: {title}', { title: article.title })}
        onPress={() => setOpen(true)}
        hitSlop={6}
        style={({ pressed }) => [styles.btn, { borderColor: c.accentBorder, backgroundColor: c.glass, opacity: pressed ? 0.8 : 1 }]}
      >
        <Icon name="help" size={22} color={c.accent} />
      </Pressable>
      <HelpSheet spot={spot} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function HelpSheet({ spot, visible, onClose }: { spot: HelpSpot; visible: boolean; onClose: () => void }) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  useCloseWhenLeft(onClose);
  const article = spotArticle(spot);
  if (!article) return null;
  const steps = article.steps.slice(0, SHEET_STEPS);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Close')} style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.sheet, paddingBottom: insets.bottom + space.lg }]}>
        <View style={styles.handle} />
        <ScrollView contentContainerStyle={styles.body}>
          <Text style={[t.label, { color: c.accent }]}>{tr('How it works')}</Text>
          <Text accessibilityRole="header" style={[t.display, { fontSize: 24, lineHeight: 29, color: c.textPrimary }]}>
            {article.title}
          </Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>{article.intro}</Text>
          {steps.map((step, i) => (
            <View key={step.title} style={styles.step}>
              <View style={[styles.num, { backgroundColor: c.accentTint }]}>
                <Text style={[t.caption, { fontWeight: '800', color: c.accent }]}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{step.title}</Text>
                <Text style={[t.caption, { lineHeight: 19, color: c.textSecondary }]}>{step.text}</Text>
              </View>
            </View>
          ))}
        </ScrollView>
        <PrimaryButton
          label={tr('Read it all in the manual')}
          onPress={() => {
            onClose();
            router.push({ pathname: '/help/[chapter]/[article]', params: { chapter: article.chapterId, article: article.id } });
          }}
        />
        <TextButton label={tr('Close')} onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrim: { flex: 1, backgroundColor: 'rgba(3,5,10,0.6)' },
  sheet: {
    maxHeight: '85%',
    gap: space.md,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: 'rgba(233,213,255,0.3)',
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)' },
  body: { gap: space.md },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  num: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
