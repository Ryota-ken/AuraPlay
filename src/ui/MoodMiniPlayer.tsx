import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { mix } from "../theme/colorMath.js";
import { buildThemeDerivatives } from "../theme/moodTheme.js";
import type { MoodTheme } from "../theme/types.js";

interface MoodMiniPlayerProps {
  theme: MoodTheme;
  trackTitle: string;
  artistName: string;
  isPlaying: boolean;
  onTogglePlay: () => void;
  darkModeOverride?: boolean;
}

export function MoodMiniPlayer({
  theme,
  trackTitle,
  artistName,
  isPlaying,
  onTogglePlay,
  darkModeOverride
}: MoodMiniPlayerProps): React.JSX.Element {
  const derivatives = buildThemeDerivatives(theme);
  const surface = darkModeOverride
    ? mix(derivatives.controlSurface, "#0f1422", 0.55)
    : mix(derivatives.controlSurface, theme.secondary, 0.22);
  const buttonColor = darkModeOverride
    ? mix(theme.accent, "#1a2338", 0.35)
    : mix(theme.accent, "#ffffff", theme.mood === "chill" ? 0.18 : 0.08);

  return (
    <View style={[styles.container, { backgroundColor: `${surface}dd`, borderColor: `${theme.accent}55` }]}>
      <View style={styles.trackMeta}>
        <Text numberOfLines={1} style={[styles.title, { color: derivatives.textPrimary }]}>
          {trackTitle}
        </Text>
        <Text numberOfLines={1} style={[styles.artist, { color: derivatives.textSecondary }]}>
          {artistName}
        </Text>
      </View>
      <Pressable
        onPress={onTogglePlay}
        style={({ pressed }) => [
          styles.playButton,
          { backgroundColor: buttonColor, opacity: pressed ? 0.85 : 1 }
        ]}
      >
        <Text style={[styles.playLabel, { color: mix(derivatives.textPrimary, "#1a1f2d", 0.35) }]}>
          {isPlaying ? "Pause" : "Play"}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12
  },
  trackMeta: {
    flex: 1,
    marginRight: 10
  },
  title: {
    fontSize: 15,
    fontWeight: "700"
  },
  artist: {
    fontSize: 12,
    marginTop: 2
  },
  playButton: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8
  },
  playLabel: {
    fontSize: 12,
    fontWeight: "700"
  }
});
