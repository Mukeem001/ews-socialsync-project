import type { ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";

export function useLayout() {
  const { width } = useWindowDimensions();
  const isCompact = width < 360;
  const isTablet = width >= 768;
  return {
    width,
    isCompact,
    isTablet,
    gutter: isTablet ? 32 : isCompact ? 14 : 20,
    maxContent: 720,
  };
}

/** Content ko bade screens par centered aur readable rakhta hai. */
export function Container({ children }: { children: ReactNode }) {
  const { gutter, maxContent } = useLayout();
  return (
    <View style={[styles.wrap, { paddingHorizontal: gutter, maxWidth: maxContent }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", alignSelf: "center", gap: 16 },
});