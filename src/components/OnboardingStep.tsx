import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space, useTheme } from '@/theme';
import { PrimaryButton, TextButton } from './Buttons';
import ScreenBackground from './ScreenBackground';

/** The shared frame of every onboarding screen: step label, title, body, CTA. */
export default function OnboardingStep({
  step,
  totalSteps = 7,
  title,
  subtitle,
  children,
  ctaLabel = 'Continue',
  onContinue,
  ctaDisabled,
  footnote,
  skipLabel,
  onSkip,
}: {
  step?: number;
  totalSteps?: number;
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
  ctaLabel?: string;
  onContinue: () => void;
  ctaDisabled?: boolean;
  footnote?: string;
  skipLabel?: string;
  onSkip?: () => void;
}) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg },
        ]}
      >
        {step ? (
          <Text style={[t.label, { color: c.textMuted }]}>
            Step {step} of {totalSteps}
          </Text>
        ) : null}
        <Text style={[t.title, { color: c.textPrimary }]}>{title}</Text>
        {subtitle ? <Text style={[t.body, { color: c.textSecondary }]}>{subtitle}</Text> : null}

        <View style={styles.body}>{children}</View>

        <PrimaryButton label={ctaLabel} onPress={onContinue} disabled={ctaDisabled} />
        {footnote ? (
          <Text style={[t.caption, styles.centered, { color: c.textMuted }]}>{footnote}</Text>
        ) : null}
        {skipLabel && onSkip ? <TextButton label={skipLabel} onPress={onSkip} /> : null}
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.md, flexGrow: 1 },
  body: { gap: space.base, flex: 1, marginVertical: space.sm },
  centered: { textAlign: 'center' },
});
