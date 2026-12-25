import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { MIN_TOUCH, space, useTheme } from "@/theme";
import { PrimaryButton, TextButton } from "./Buttons";
import Icon from "./Icon";
import ScreenBackground from "./ScreenBackground";
import { tr } from '@/i18n';
import { ONBOARDING_STEPS } from '@/lib/onboardingSteps';

/**
 * The shared frame of every onboarding screen (v2): a back button, a progress
 * bar with the step, title, body and CTA.
 */
export default function OnboardingStep({
  step,
  totalSteps = ONBOARDING_STEPS,
  title,
  subtitle,
  children,
  ctaLabel = tr("Continue"),
  onContinue,
  ctaDisabled,
  footnote,
  skipLabel,
  onSkip,
  cta,
  backdrop,
}: {
  step: number;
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
  /** Shown instead of the Continue button, e.g. a hold-to-sign button. */
  cta?: React.ReactNode;
  /** Drawn behind the whole screen, e.g. the breathing aurora of the pause. */
  backdrop?: React.ReactNode;
}) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <ScreenBackground>
      {backdrop}
      <ScrollView
        // Starts under the status bar, so nothing slides behind the clock.
        style={{ marginTop: insets.top }}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: space.lg,
            paddingBottom: insets.bottom + space.lg,
          },
        ]}
      >
        <View style={styles.head}>
          {router.canGoBack() ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr("Back")}
              onPress={() => router.back()}
              style={[
                styles.back,
                { backgroundColor: c.glass, borderColor: c.glassBorder },
              ]}
            >
              <Icon
                name="back"
                size={20}
                color={c.textPrimary}
                strokeWidth={2}
              />
            </Pressable>
          ) : null}
          <View style={styles.progressWrap}>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={tr("Setup progress")}
              accessibilityValue={{ min: 1, max: totalSteps, now: step }}
              style={[styles.track, { backgroundColor: c.track }]}
            >
              <View
                style={{ width: `${(step / totalSteps) * 100}%`, height: 6 }}
              >
                <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
                  <Defs>
                    <LinearGradient
                      id="onb-progress"
                      x1="0"
                      y1="0"
                      x2="1"
                      y2="0"
                    >
                      <Stop offset="0" stopColor={c.gradientFrom} />
                      <Stop offset="1" stopColor={c.gradientTo} />
                    </LinearGradient>
                  </Defs>
                  <Rect
                    x="0"
                    y="0"
                    width="100%"
                    height="6"
                    rx="3"
                    fill="url(#onb-progress)"
                  />
                </Svg>
              </View>
            </View>
            <Text
              style={[
                t.caption,
                { fontSize: 12, fontWeight: "600", color: c.textSecondary },
              ]}
            >
              {tr("Step {step} of {total}", { step, total: totalSteps })}
            </Text>
          </View>
        </View>
        <Text style={[t.title, { color: c.textPrimary }]}>{title}</Text>
        {subtitle ? (
          <Text style={[t.body, { color: c.textSecondary }]}>{subtitle}</Text>
        ) : null}

        <View style={styles.body}>{children}</View>

        {cta ?? <PrimaryButton label={ctaLabel} onPress={onContinue} disabled={ctaDisabled} />}
        {footnote ? (
          <Text style={[t.caption, styles.centered, { color: c.textMuted }]}>
            {footnote}
          </Text>
        ) : null}
        {skipLabel && onSkip ? (
          <TextButton label={skipLabel} onPress={onSkip} />
        ) : null}
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    marginBottom: space.sm,
  },
  back: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  progressWrap: { flex: 1, gap: 6 },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  content: { paddingHorizontal: space.lg, gap: space.md, flexGrow: 1 },
  body: { gap: space.base, flex: 1, marginVertical: space.sm },
  centered: { textAlign: "center" },
});
