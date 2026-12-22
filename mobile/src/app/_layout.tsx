import { useCallback } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider } from "../ThemeContext";

SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 850, fade: true });

export default function RootLayout() {
  const onLayoutRootView = useCallback(() => {
    SplashScreen.hide();
  }, []);

  return (
    <ThemeProvider>
      <SafeAreaProvider>
        <View onLayout={onLayoutRootView} style={{ flex: 1 }}>
          <Stack screenOptions={{ headerShown: false }} />
        </View>
      </SafeAreaProvider>
    </ThemeProvider>
  );
}
