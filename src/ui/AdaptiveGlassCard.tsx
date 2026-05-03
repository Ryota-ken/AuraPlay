import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { mix } from "../theme/colorMath.js";
import { buildThemeDerivatives } from "../theme/moodTheme.js";
import type { MoodTheme } from "../theme/types.js";

interface AdaptiveGlassCardProps {
  theme: MoodTheme;
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
  darkModeOverride?: boolean;
}

export function AdaptiveGlassCard({
  theme,
  title,
  subtitle,
  children,
  darkModeOverride
}: AdaptiveGlassCardProps): React.JSX.Element {
  const derivatives = buildThemeDerivatives(theme);
  const cardBg = darkModeOverride
    ? mix(theme.primary, "#111522", 0.55)
    : mix(theme.primary, "#ffffff", theme.mood === "late_night" ? 0.1 : 0.3);
  return (
    <View style={[styles.card, { backgroundColor: cardBg, borderColor: `${theme.accent}55` }]}>
      <Text style={[styles.title, { color: derivatives.textPrimary }]}>{title}</Text>
      {subtitle ? <Text style={[styles.subtitle, { color: derivatives.textSecondary }]}>{subtitle}</Text> : null}
      <View>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    padding: 16,
    borderWidth: 1
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 6
  },
  subtitle: {
    fontSize: 13,
    marginBottom: 12
  }
});
