import { useCallback } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 650, fade: true });

export default function RootLayout() {
  const onLayoutRootView = useCallback(() => {
    SplashScreen.hide();
  }, []);

  return (
    <SafeAreaProvider>
      <View onLayout={onLayoutRootView} style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false }} />
      </View>
    </SafeAreaProvider>
  );
}
