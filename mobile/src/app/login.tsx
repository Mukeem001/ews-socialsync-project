import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import AuthScreen from "../AuthScreen";
import { storeAuthenticated } from "../api";
import { colors } from "../ui";

export default function LoginRoute() {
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
