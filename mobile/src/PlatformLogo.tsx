import { FontAwesome6 } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import type { Platform } from "./types";

const instagramGradient = ["#FEDA75", "#FA7E1E", "#D62976", "#962FBF", "#4F5BD5"] as const;

const solid: Record<Exclude<Platform, "Instagram">, { bg: string; icon: string }> = {
  Facebook: { bg: "#1877F2", icon: "facebook-f" },
  LinkedIn: { bg: "#0A66C2", icon: "linkedin-in" },
  Threads: { bg: "#000000", icon: "threads" },
};

export function PlatformLogo({
  platform,
  size = 36,
  monochrome = false,
}: {
  platform: Platform;
  size?: number;
  monochrome?: boolean;
}) {
  const box = { width: size, height: size, borderRadius: Math.round(size * 0.3) };
  const glyph = Math.round(size * 0.52);

  if (monochrome) {
    const icon = platform === "Instagram" ? "instagram" : solid[platform].icon;
    return (
      <View accessibilityLabel={platform} style={[styles.base, box]}>
        <FontAwesome6
          name={icon as never}
          size={glyph}
          color="#FFFFFF"
          style={styles.monochromeIcon}
        />
      </View>
    );
  }

  if (platform === "Instagram") {
    return (
      <LinearGradient
        accessibilityLabel="Instagram"
        colors={instagramGradient}
        start={{ x: 0.1, y: 1 }}
        end={{ x: 0.9, y: 0 }}
        style={[styles.base, box]}
      >
        <FontAwesome6 name="instagram" size={glyph} color="#FFFFFF" />
      </LinearGradient>
    );
  }
  const { bg, icon } = solid[platform];
  return (
    <View accessibilityLabel={platform} style={[styles.base, box, { backgroundColor: bg }]}>
      <FontAwesome6 name={icon as never} size={glyph} color="#FFFFFF" />
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center" },
  monochromeIcon: {
    textShadowColor: "rgba(45,28,95,0.8)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
});