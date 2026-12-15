import { useState } from "react";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import {
  apiRequest,
  responseError,
  storeAuthenticated,
} from "./api";
import { useWorkspace } from "./WorkspaceContext";
import { Card, colors, Notice, PrimaryButton, ScreenTitle } from "./ui";

export default function ProfileScreen() {
  const { profileId, profiles, personalAccountCount } = useWorkspace();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const activeProfile = profiles.find((profile) => profile.id === profileId);
  const name = activeProfile?.name ?? "Personal account";
  const accountCount =
    activeProfile?.accountCount ?? personalAccountCount;

  async function logout() {
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest("/api/auth/logout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!response.ok) throw new Error(await responseError(response));
      await storeAuthenticated(false);
      router.replace("/login");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to log out.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <ScreenTitle
        eyebrow="Account"
        title="Your profile"
        detail="Manage the active workspace for your SocialSync app."
      />
      <Card style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {activeProfile
              ? activeProfile.name
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => part[0] ?? "")
                  .join("")
                  .toUpperCase()
              : "P"}
          </Text>
        </View>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.detail}>
          {accountCount} connected account{accountCount === 1 ? "" : "s"}
        </Text>
      </Card>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <PrimaryButton
        busy={busy}
        label="Log out"
        onPress={() => void logout()}
        style={styles.logoutButton}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: 16, paddingHorizontal: 20, paddingTop: 18 },
  profileCard: { alignItems: "center", paddingVertical: 24 },
  avatar: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: colors.purpleLight,
  },
  avatarText: { color: colors.purple, fontSize: 20, fontWeight: "800" },
  name: { color: colors.ink, fontSize: 17, fontWeight: "700" },
  detail: { color: colors.muted, fontSize: 12 },
  logoutButton: { backgroundColor: colors.red },
});
