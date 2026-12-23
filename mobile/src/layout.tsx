import type { ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";

export function useLayout() {
  const { width } = useWindowDimensions();
  const device: "desktop" | "tablet" | "phone" =
    width >= 1024 ? "desktop" : width >= 600 ? "tablet" : "phone";
  return {
    width,
    device,
    wide: device !== "phone",
    gutter:
      device === "phone"
        ? width < 350
          ? 12
          : width < 400
            ? 16
            : 20
        : device === "tablet"
          ? 28
          : 32,
  };
}

export function Container({ children }: { children: ReactNode }) {
  const { gutter } = useLayout();
  return (
    <View style={[styles.wrap, { paddingHorizontal: gutter }]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: "100%",
    maxWidth: 1120,
    alignSelf: "center",
    gap: 16,
  },
});