import { createContext, useContext, type ReactNode } from "react";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { colors, type ThemeColors, type ThemeMode } from "./theme";

interface ThemeContextValue {
  mode: ThemeMode;
  colors: ThemeColors;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeContext.Provider value={{ mode: "light", colors }}>
      <View style={styles.root}>
        <StatusBar style="dark" />
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider.");
  }
  return context;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
});
