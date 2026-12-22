import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "../ThemeContext";

function firstString(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function OAuthCallbackRoute() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{
    socialConnect?: string | string[];
    platform?: string | string[];
    reason?: string | string[];
    selectionId?: string | string[];
  }>();
  const router = useRouter();
  const socialConnect = firstString(params.socialConnect);
  const platform = firstString(params.platform);
  const reason = firstString(params.reason);
  const selectionId = firstString(params.selectionId);

  useEffect(() => {
    router.replace({
      pathname: "/(tabs)/accounts",
      params: {
        socialConnect,
        platform,
        reason,
        selectionId,
      },
    });
  }, [platform, reason, router, selectionId, socialConnect]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ActivityIndicator color={colors.purple} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
