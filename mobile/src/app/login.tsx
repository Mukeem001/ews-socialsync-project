import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import AuthScreen from "../AuthScreen";
import { storeAuthenticated } from "../api";
import { useTheme } from "../ThemeContext";

export default function LoginRoute() {
  const { colors } = useTheme();
  async function onAuthenticated() {
    await storeAuthenticated(true);
    router.replace("/(tabs)");
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <AuthScreen onAuthenticated={onAuthenticated} />
    </SafeAreaView>
  );
}
