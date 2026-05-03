import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, ImageBackground, StyleSheet, View } from "react-native";
import LinearGradient from "react-native-linear-gradient";
import { buildThemeDerivatives } from "../theme/moodTheme.js";
import type { MoodTheme } from "../theme/types.js";

interface AdaptiveGradientBackgroundProps {
  albumArtUri?: string;
  theme: MoodTheme;
  children?: React.ReactNode;
  darkModeOverride?: boolean;
}

export function AdaptiveGradientBackground({
  albumArtUri,
  theme,
  children,
  darkModeOverride
}: AdaptiveGradientBackgroundProps): React.JSX.Element {
  const derivatives = buildThemeDerivatives(theme);
  const opacity = useRef(new Animated.Value(1)).current;
  const [nextGradient, setNextGradient] = useState<[string, string]>([
    derivatives.backgroundTop,
    derivatives.backgroundBottom
  ]);
  const [currentGradient, setCurrentGradient] = useState<[string, string]>([
    derivatives.backgroundTop,
    derivatives.backgroundBottom
  ]);

  useEffect(() => {
    setNextGradient([derivatives.backgroundTop, derivatives.backgroundBottom]);
    opacity.setValue(0);
    Animated.timing(opacity, {
      toValue: 1,
      duration: 800,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true
    }).start(() => {
      setCurrentGradient([derivatives.backgroundTop, derivatives.backgroundBottom]);
    });
  }, [derivatives.backgroundTop, derivatives.backgroundBottom, opacity]);

  return (
    <View style={styles.container}>
      <LinearGradient colors={currentGradient} style={styles.fill} />
      <Animated.View style={[styles.fill, { opacity }]}>
        <LinearGradient colors={nextGradient} style={styles.fill} />
      </Animated.View>

      {albumArtUri ? (
        <ImageBackground
          source={{ uri: albumArtUri }}
          blurRadius={34}
          style={styles.fill}
          imageStyle={{ opacity: 0.45 }}
        />
      ) : null}
      <View
        style={[
          styles.frostedOverlay,
          { backgroundColor: darkModeOverride ? "rgba(15, 18, 28, 0.80)" : "rgba(235, 240, 255, 0.80)" }
        ]}
      />
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFill
  },
  container: {
    flex: 1
  },
  frostedOverlay: {
    ...StyleSheet.absoluteFill
  },
  content: {
    flex: 1
  }
});
